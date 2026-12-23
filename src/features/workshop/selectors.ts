/** Selector thuần của màn Xưởng in — không side effect. */

import { WORKSHOP_LABELS } from "@/constants";
import { textIncludes } from "@/lib/text-match";

import type { WorkshopStatus } from "@/constants";
import type { PaginatedResponse } from "@/lib/api/query-factory";
import type { Workshop } from "./types";

export interface WorkshopPageParams {
  q: string;
  warehouseId: string | null;
  status: WorkshopStatus | null;
  /** Từ 0. */
  page: number;
  size: number;
}

/** Lọc theo kho, trạng thái, mã / tên rồi cắt trang; giữ thứ tự BE (mã kho, mã xưởng). */
export function workshopPage(
  workshops: readonly Workshop[],
  { q, warehouseId, status, page, size }: WorkshopPageParams,
): PaginatedResponse<Workshop> & { warehouses: WarehouseFilterOption[] } {
  const rows = workshops.filter(
    (row) =>
      (!warehouseId || row.warehouseId === warehouseId) &&
      (!status || row.status === status) &&
      (!q.trim() || textIncludes(row.code, q) || textIncludes(row.name, q)),
  );
  const totalPages = Math.ceil(rows.length / size);
  return {
    items: rows.slice(page * size, (page + 1) * size),
    page,
    size,
    totalElements: rows.length,
    totalPages,
    hasNext: page + 1 < totalPages,
    hasPrevious: page > 0,
    warehouses: warehousesOf(workshops),
  };
}

export interface WarehouseFilterOption {
  value: string;
  label: string;
}

/** Kho có xưởng, theo thứ tự BE — lựa chọn của ô lọc (không cần quyền đọc danh mục kho). */
export function warehousesOf(workshops: readonly Workshop[]): WarehouseFilterOption[] {
  const seen = new Map<string, string>();
  for (const row of workshops)
    if (!seen.has(row.warehouseId)) seen.set(row.warehouseId, warehouseLabelOf(row));
  return [...seen].map(([value, label]) => ({ value, label }));
}

export const warehouseLabelOf = (row: Pick<Workshop, "warehouseCode" | "warehouseName">): string =>
  [row.warehouseCode, row.warehouseName].filter(Boolean).join(" · ");

/** "Flexo, Offset (đã tắt)"; xưởng chưa khai cách in nào thì không in được gì. */
export const methodNamesOf = (row: Pick<Workshop, "printMethods">): string =>
  row.printMethods
    .map((method) =>
      method.status === "ACTIVE" ? method.name : WORKSHOP_LABELS.methodInactive(method.name),
    )
    .join(", ") || WORKSHOP_LABELS.noMethods;
