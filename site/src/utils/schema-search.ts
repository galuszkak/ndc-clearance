import { SEARCH } from "./constants";
import {
    getDocumentation,
    getIconType,
    matchesSearch,
    resolveChildren,
    resolveTypeName,
    stripNamespacePrefix,
} from "./schema-helpers";
import type { SearchResult } from "./types";

interface Entry {
    node: Element;
    name: string;
    doc: string;
    parents: Entry[];
    children: Entry[];
}

// A shared type can occur under many paths. Index each declaration once,
// retaining the edges so results can still navigate to each occurrence.
async function buildIndex(root: Element, definitions: Record<string, Element>) {
    const entries = new Map<Element, Entry>();
    const cache = new Map<string, Element[]>();
    function entry(node: Element): Entry {
        const existing = entries.get(node);
        if (existing) return existing;
        const item: Entry = {
            node,
            name:
                node.getAttribute("name") ||
                stripNamespacePrefix(node.getAttribute("ref")) ||
                "",
            doc: getDocumentation(node),
            parents: [],
            children: [],
        };
        entries.set(node, item);
        return item;
    }

    const start = entry(root);
    let count = 0;
    // Map iteration includes newly discovered children in insertion order (BFS).
    for (const current of entries.values()) {
        for (const child of resolveChildren(current.node, definitions, cache)) {
            const next = entry(child);
            if (!next.name) continue;
            current.children.push(next);
            next.parents.push(current);
        }
        if (++count % SEARCH.CHUNK_SIZE === 0) {
            await new Promise((resolve) => setTimeout(resolve, 0));
        }
    }
    return { start, entries };
}

interface Path {
    entry: Entry;
    path: string;
    parent?: Path;
}

function containsAncestor(current: Path | undefined, child: Entry) {
    while (current) {
        if (current.entry === child) return true;
        current = current.parent;
    }
    return false;
}

export function createSchemaSearch(
    root: Element,
    definitions: Record<string, Element>,
) {
    let index: ReturnType<typeof buildIndex> | undefined;
    return async (
        query: string,
        signal?: AbortSignal,
    ): Promise<SearchResult[]> => {
        const { start, entries } = await (index ??= buildIndex(
            root,
            definitions,
        ));
        if (signal?.aborted) return [];

        const matches = new Map<Entry, SearchResult["matchType"]>();
        const relevant = new Set<Entry>();
        for (const item of entries.values()) {
            const { nameMatch, docMatch } = matchesSearch(
                item.name,
                item.doc,
                query,
            );
            if (nameMatch || docMatch) {
                matches.set(item, nameMatch ? "name" : "doc");
                relevant.add(item);
            }
        }
        if (!matches.size) return [];

        // Walk backwards from matches to exclude entire unrelated subtrees.
        for (const item of relevant) {
            for (const parent of item.parents) relevant.add(parent);
        }

        const queue: Path[] = [{ entry: start, path: `/${start.name}` }];
        const results = new Map<string, SearchResult>();
        for (let i = 0; i < queue.length; i++) {
            if (i && i % SEARCH.CHUNK_SIZE === 0) {
                await new Promise((resolve) => setTimeout(resolve, 0));
                if (signal?.aborted) return [];
            }
            const current = queue[i];
            const { entry, path } = current;
            const matchType = matches.get(entry);
            if (matchType && !results.has(path)) {
                const { name, doc, node } = entry;
                const typeName = resolveTypeName(node, definitions);
                results.set(path, {
                    name,
                    path,
                    type: "Element",
                    doc:
                        doc.substring(0, 100) + (doc.length > 100 ? "..." : ""),
                    matchType,
                    iconType: getIconType(name, typeName),
                    typeName: typeName || undefined,
                });
                if (results.size >= SEARCH.MAX_RESULTS) break;
            }
            for (const child of entry.children) {
                if (relevant.has(child) && !containsAncestor(current, child)) {
                    queue.push({
                        entry: child,
                        path: `${path}/${child.name}`,
                        parent: current,
                    });
                }
            }
        }
        return [...results.values()].sort(
            (a, b) =>
                Number(a.matchType === "doc") - Number(b.matchType === "doc"),
        );
    };
}
