import { describe, expect, it } from "vitest";

import {
  inWarehouse,
  lockedWarehouseId,
  otherWarehouseShipmentIds,
  selectAllWarehouseId,
} from "./warehouse-selection";

const list = ["a1", "b1", "a2"].map((shipmentId) => ({ shipmentId }));
const warehouseOf = new Map([
  ["a1", "WH-A"],
  ["b1", "WH-B"],
  ["a2", "WH-A"],
]);

describe("lockedWarehouseId", () => {
  it("is null while nothing is chosen (unlocked)", () => {
    expect(lockedWarehouseId(list, warehouseOf, new Set())).toBeNull();
  });

  it("is the warehouse of the first chosen shipment in list order", () => {
    expect(lockedWarehouseId(list, warehouseOf, new Set(["b1"]))).toBe("WH-B");
    expect(lockedWarehouseId(list, warehouseOf, new Set(["a2", "a1"]))).toBe("WH-A");
  });

  it("ignores a chosen id that is no longer a candidate", () => {
    expect(lockedWarehouseId(list, warehouseOf, new Set(["gone"]))).toBeNull();
  });
});

describe("otherWarehouseShipmentIds", () => {
  it("blocks nothing when unlocked", () => {
    expect(otherWarehouseShipmentIds(list, warehouseOf, new Set(), null).size).toBe(0);
  });

  it("blocks the unchosen shipments of other warehouses only", () => {
    expect([...otherWarehouseShipmentIds(list, warehouseOf, new Set(["a1"]), "WH-A")]).toEqual([
      "b1",
    ]);
  });
});

describe("selectAllWarehouseId / inWarehouse", () => {
  it("select-all follows the lock, else the first listed shipment's warehouse", () => {
    expect(selectAllWarehouseId(list, warehouseOf, "WH-B")).toBe("WH-B");
    expect(selectAllWarehouseId(list, warehouseOf, null)).toBe("WH-A");
    expect(selectAllWarehouseId([], warehouseOf, null)).toBeNull();
  });

  it("keeps one warehouse's shipments, or everything when there is no warehouse to compare", () => {
    expect(inWarehouse(list, warehouseOf, "WH-A").map((c) => c.shipmentId)).toEqual(["a1", "a2"]);
    expect(inWarehouse(list, warehouseOf, null)).toHaveLength(3);
  });
});
