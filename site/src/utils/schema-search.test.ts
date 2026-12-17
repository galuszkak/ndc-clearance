import { expect, it } from "vitest";
import { SEARCH } from "./constants";
import { createSchemaSearch } from "./schema-search";

function searchFixture(children: string, types = "") {
    const doc = new DOMParser().parseFromString(
        `<schema>
            <element name="Root" type="RootType"/>
            <complexType name="RootType"><sequence>${children}</sequence></complexType>
            ${types}
        </schema>`,
        "application/xml",
    );
    const defs = Object.fromEntries(
        Array.from(doc.documentElement.children, (node) => [
            `${node.localName}:${node.getAttribute("name")}`,
            node,
        ]),
    );
    return createSchemaSearch(defs["element:Root"], defs);
}

it("finds names and documentation beyond the former 2,000-node cutoff", async () => {
    const fields = Array.from(
        { length: 2000 },
        (_, i) => `<element name="Field${i}"/>`,
    );
    const search = searchFixture(`${fields.join("")}
        <element name="Last"><annotation><documentation>Unusual description</documentation></annotation></element>`);
    expect(await search("last")).toMatchObject([
        { path: "/Root/Last", matchType: "name" },
    ]);
    expect(await search("unusual")).toMatchObject([
        { path: "/Root/Last", matchType: "doc" },
    ]);
    expect(await search("absent")).toEqual([]);
    expect(await search("Field")).toHaveLength(SEARCH.MAX_RESULTS);
});

it("keeps distinct paths through a shared type and stops recursive cycles", async () => {
    const search = searchFixture(
        `<element name="A" type="Shared"/><element name="B" type="Shared"/>`,
        `<complexType name="Shared"><sequence>
            <element name="Child" type="Shared"/>
            <element name="Value"/>
        </sequence></complexType>`,
    );
    expect((await search("value")).map((result) => result.path)).toEqual([
        "/Root/A/Value",
        "/Root/B/Value",
        "/Root/A/Child/Value",
        "/Root/B/Child/Value",
    ]);
    expect(await search("missing")).toEqual([]);
});

it("allows repeated names on different declarations and ignores cancelled queries", async () => {
    const search = searchFixture(
        `<element name="Item" type="Outer"/>`,
        `<complexType name="Outer"><sequence><element name="Item" type="Inner"/></sequence></complexType>
        <complexType name="Inner"><sequence><element name="Leaf"/></sequence></complexType>`,
    );
    const controller = new AbortController();
    const pending = search("Item", controller.signal);
    controller.abort();
    expect(await pending).toEqual([]);
    expect(await search("leaf")).toMatchObject([
        { path: "/Root/Item/Item/Leaf" },
    ]);
});
