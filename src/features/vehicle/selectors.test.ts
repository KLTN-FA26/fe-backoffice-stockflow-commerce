import { describe, expect, it } from "vitest";

import { fleetTypeLabel, groupFleetByWarehouse } from "./selectors";

import type { FleetRow } from "./types";

const row = (
  warehouseId: string,
  code: string,
  available: number,
  maintenance = 0,
  inactive = 0,
): FleetRow => ({
  warehouseId,
  warehouseCode: warehouseId.toUpperCase(),
  warehouseName: `Kho ${warehouseId}`,
  vehicleTypeId: code,
  vehicleTypeCode: code,
  vehicleTypeName: null,
  vehicleTypeKind: "TRUCK",
  available,
  maintenance,
  inactive,
});

describe("groupFleetByWarehouse — kho nào có xe nào", () => {
  it("gom theo kho, cộng từng trạng thái, giữ thứ tự BE", () => {
    const groups = groupFleetByWarehouse([
      row("hcm", "T5", 3, 1),
      row("hcm", "T8", 2, 0, 1),
      row("han", "T5", 1),
    ]);
    expect(groups.map((g) => g.label)).toEqual(["HCM · Kho hcm", "HAN · Kho han"]);
    expect(groups[0]).toMatchObject({ available: 5, maintenance: 1, inactive: 1 });
    expect(groups[0]?.types).toHaveLength(2);
  });

  it("bỏ kho không còn xe", () => {
    expect(groupFleetByWarehouse([row("x", "T5", 0)])).toEqual([]);
  });

  it("nhãn loại xe là mã, thiếu mã thì tên", () => {
    expect(fleetTypeLabel({ vehicleTypeCode: "TRUCK-5T", vehicleTypeName: "Xe 5 tấn" })).toBe(
      "TRUCK-5T",
    );
    expect(fleetTypeLabel({ vehicleTypeCode: null, vehicleTypeName: "Xe 5 tấn" })).toBe("Xe 5 tấn");
  });
});
