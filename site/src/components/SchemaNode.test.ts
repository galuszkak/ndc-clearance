import { render } from "@testing-library/svelte";
import { expect, it } from "vitest";
import SchemaNode from "./SchemaNode.svelte";

it("keeps collapsed branches lazy during search and opens the selected path", async () => {
    const doc = new DOMParser().parseFromString(
        `<schema>
            <element name="Order" type="OrderType"/>
            <complexType name="OrderType">
                <sequence><element name="PaxID"/></sequence>
            </complexType>
        </schema>`,
        "application/xml",
    );
    const { container, rerender, getByText } = render(SchemaNode, {
        node: doc.querySelector("element")!,
        doc,
        definitions: {
            "complexType:OrderType": doc.querySelector("complexType")!,
        },
        depth: 2,
        path: "/Root/Data/Order",
    });

    await rerender({ searchQuery: "pax" });
    expect(container.querySelectorAll(".node-row")).toHaveLength(1);
    await rerender({ targetPath: "/Root/Data/OrderItem/PaxID" });
    expect(container.querySelectorAll(".node-row")).toHaveLength(1);
    await rerender({ targetPath: "/Root/Data/Order/PaxID" });
    expect(getByText("PaxID")).toBeVisible();
});
