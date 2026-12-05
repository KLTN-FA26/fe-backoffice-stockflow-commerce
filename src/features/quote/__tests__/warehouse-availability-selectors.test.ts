import { describe, expect, it } from "vitest";

import { availabilityInput, warehouseHint } from "../warehouse-availability-selectors";

describe("availabilityInput — the form's lines the hint asks about", () => {
  it("skips lines still being typed (no SKU, no whole number ≥ 1)", () => {
    expect(
      availabilityInput([
        { sku: " A ", cartons: "4" },
        { sku: "", cartons: "2" },
        { sku: "B", cartons: "" },
        { sku: "C", cartons: "0" },
        { sku: "D", cartons: "1.5" },
      ]),
    ).toEqual({ lines: [{ sku: "A", cartons: 4 }] });
  });

  it("nothing complete, or a count the BE refuses (> 3000) → nothing asked", () => {
    expect(availabilityInput([])).toBeNull();
    expect(availabilityInput([{ sku: "", cartons: "" }])).toBeNull();
    expect(
      availabilityInput([
        { sku: "A", cartons: "4" },
        { sku: "B", cartons: "3001" },
      ]),
    ).toBeNull();
  });
});

describe("warehouseHint", () => {
  const base = {
    warehouseId: "w",
    warehouseCode: "W",
    warehouseName: "Kho W",
    holdsEveryLine: false,
    availableCartons: 12,
    lines: [
      { sku: "A", cartons: 30, availableCartons: 12 },
      { sku: "B", cartons: 10, availableCartons: 0 },
    ],
    exceedsProjected: false,
    exceedsIfAllApproved: true,
  };
  it("short of stock: cartons it could promise of all asked; room from exceedsProjected only", () => {
    expect(warehouseHint(base)).toBe("Có 12/40 thùng · Đủ chỗ");
    expect(warehouseHint({ ...base, exceedsProjected: true })).toBe("Có 12/40 thùng · Thiếu chỗ");
  });
  it("every line held → 'Đủ hàng'", () => {
    expect(warehouseHint({ ...base, holdsEveryLine: true })).toBe("Đủ hàng · Đủ chỗ");
  });
});
