/** Hàm thuần của danh mục xe — gom số xe theo kho cho khối "Kho nào có xe nào". */

import type { FleetRow } from "./types";

export interface FleetWarehouse {
  warehouseId: string;
  label: string;
  available: number;
  maintenance: number;
  inactive: number;
  types: FleetRow[];
}

const sum = (rows: FleetRow[], pick: (row: FleetRow) => number) =>
  rows.reduce((total, row) => total + pick(row), 0);

/** Nhãn kho "mã · tên" (thiếu thì phần còn lại); không bao giờ hiện id (backoffice-erp-ui B17b). */
export function fleetWarehouseLabel(
  row: Pick<FleetRow, "warehouseCode" | "warehouseName">,
): string {
  return [row.warehouseCode, row.warehouseName].filter(Boolean).join(" · ");
}

/** Nhóm các dòng (kho × loại) theo kho, giữ thứ tự BE (theo mã kho rồi mã loại); kho không còn xe nào thì bỏ. */
export function groupFleetByWarehouse(rows: readonly FleetRow[]): FleetWarehouse[] {
  const byWarehouse = new Map<string, FleetRow[]>();
  for (const row of rows) {
    const list = byWarehouse.get(row.warehouseId) ?? [];
    list.push(row);
    byWarehouse.set(row.warehouseId, list);
  }
  return [...byWarehouse.entries()]
    .map(([warehouseId, types]) => ({
      warehouseId,
      label: fleetWarehouseLabel(types[0] ?? {}),
      available: sum(types, (r) => r.available),
      maintenance: sum(types, (r) => r.maintenance),
      inactive: sum(types, (r) => r.inactive),
      types,
    }))
    .filter((w) => w.available + w.maintenance + w.inactive > 0);
}

/** Tên loại xe ngắn trong khối tổng hợp: mã, hoặc tên khi thiếu mã. */
export function fleetTypeLabel(row: Pick<FleetRow, "vehicleTypeCode" | "vehicleTypeName">): string {
  return row.vehicleTypeCode ?? row.vehicleTypeName ?? "";
}
