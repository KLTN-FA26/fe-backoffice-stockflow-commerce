/** Selector thuần của màn Xưởng in — không side effect. */

import { WORKSHOP_LABELS } from "@/constants";
import { textIncludes } from "@/lib/text-match";

import type { WorkshopStatus } from "@/constants";
import type { PaginatedResponse } from "@/lib/api/query-factory";
import type { AssignedWarehouses } from "@/lib/auth";
import type { Workshop, WorkshopProgress } from "./types";

/** Số thùng đang làm của một xưởng. */
export interface WorkshopFigures {
  openOrders: number;
  cartons: number;
  awaiting: number;
  /** Đã in xong = chờ kho đếm + đã nhập. */
  done: number;
  remaining: number;
}

/** `figures` null = không biết (đang tải, lỗi, kho ngoài phạm vi) → hiện "—", không hiện 0. */
export type WorkshopRow = Workshop & { figures: WorkshopFigures | null };
export type FiguresOf = (workshop: Workshop) => WorkshopFigures | null;

const NO_WORK: WorkshopFigures = { openOrders: 0, cartons: 0, awaiting: 0, done: 0, remaining: 0 };

/**
 * Tra số thùng theo xưởng. Xưởng vắng mặt trong kết quả = không có đơn đang làm (0), trừ khi kho của xưởng nằm ngoài kho
 * được gán: BE cắt `/workshops/progress` theo kho của người xem nhưng không cắt `/workshops`, nên ở đó là không biết.
 */
export function figuresLookup(
  progress: readonly WorkshopProgress[] | undefined,
  assigned: AssignedWarehouses,
): FiguresOf {
  if (!progress) return () => null;
  const index = new Map(
    progress.map((row): [string, WorkshopFigures] => [
      row.workshopId,
      {
        openOrders: row.openProductionOrders,
        cartons: row.cartons,
        awaiting: row.awaitingReceiptCartons,
        done: row.awaitingReceiptCartons + row.receivedCartons,
        remaining: row.remainingCartons,
      },
    ]),
  );
  const visible = new Set(assigned.warehouses.map((warehouse) => warehouse.id));
  return ({ id, warehouseId }) =>
    index.get(id) ?? (assigned.scope === "all" || visible.has(warehouseId) ? NO_WORK : null);
}

export type SortDirection = "asc" | "desc";

/** Theo "Còn phải làm"; xưởng không biết số luôn đứng cuối, bằng nhau thì giữ thứ tự BE. */
const byRemaining = (direction: SortDirection) => (a: WorkshopRow, b: WorkshopRow) => {
  if (!a.figures || !b.figures) return Number(!a.figures) - Number(!b.figures);
  const difference = a.figures.remaining - b.figures.remaining;
  return direction === "asc" ? difference : -difference;
};

export interface WorkshopPageParams {
  q: string;
  warehouseId: string | null;
  status: WorkshopStatus | null;
  /** Chiều sắp xếp theo "Còn phải làm"; null = thứ tự BE. */
  remainingSort: SortDirection | null;
  /** Từ 0. */
  page: number;
  size: number;
}

/** Lọc theo kho, trạng thái, mã / tên, ghép số thùng, sắp xếp rồi cắt trang; mặc định theo BE (mã kho, mã xưởng). */
export function workshopPage(
  workshops: readonly Workshop[],
  { q, warehouseId, status, remainingSort, page, size }: WorkshopPageParams,
  figuresOf: FiguresOf,
): PaginatedResponse<WorkshopRow> & { warehouses: WarehouseFilterOption[] } {
  const rows = workshops
    .filter(
      (row) =>
        (!warehouseId || row.warehouseId === warehouseId) &&
        (!status || row.status === status) &&
        (!q.trim() || textIncludes(row.code, q) || textIncludes(row.name, q)),
    )
    .map((row): WorkshopRow => ({ ...row, figures: figuresOf(row) }));
  if (remainingSort) rows.sort(byRemaining(remainingSort));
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
