import { describe, expect, it } from "vitest";

import { BAG_BODY, BOX_BODY } from "../test-fixtures";
import { measuredRows } from "./default-rows";

import type { PrintMaterial } from "@/lib/references/print-materials";

const material = (id: string, shape: string, name: string): PrintMaterial => ({
  id,
  code: "kraft-white",
  name,
  shape,
  tone: "WHITE",
  sortOrder: 0,
  status: "ACTIVE",
  version: 0,
  templateCount: 0,
  typeCodes: [],
});
// One code, two materials: the bag's paper and the box's card are told apart by the shape.
const materials = [
  material("m-bag", "BAG", "Giấy kraft trắng"),
  material("m-box", "BOX", "Bìa kraft trắng"),
];

describe("measuredRows", () => {
  it("a box: its three sizes in mm, then the name of its own card", () => {
    expect(measuredRows(BOX_BODY.model, materials)).toEqual([
      { label: "Chiều rộng", value: "200,0 mm" },
      { label: "Chiều sâu", value: "150,0 mm" },
      { label: "Chiều cao", value: "80,0 mm" },
      { label: "Chất liệu (đọc từ file)", value: "Bìa kraft trắng" },
    ]);
  });

  it("a bag of the same material code keeps the bag's name", () => {
    const bag = { ...BAG_BODY.model, material: "kraft-white" };
    expect(measuredRows(bag, materials).at(-1)?.value).toBe("Giấy kraft trắng");
  });

  it("the code while the materials are not read", () => {
    expect(measuredRows(BOX_BODY.model).at(-1)?.value).toBe("kraft-white");
  });
});
