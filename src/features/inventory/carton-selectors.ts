/**
 * Selector thuần của màn Thùng hàng (LPN) — link từ một thùng sang nơi xử lý nó. Thùng ở kho nào thì mở trong tab Kho
 * của kho đó (prefix = `warehouseCode`, BE: mã kho là tiền tố mã vị trí).
 */

import { ADMIN_ROUTES, CARTON_OPEN_TASK_TYPES, WORKSPACE_PATHS } from "@/constants";

import type { CartonOpenTaskType } from "@/constants";

export const isOpenTaskType = (value: string): value is CartonOpenTaskType =>
  CARTON_OPEN_TASK_TYPES.some((type) => type === value);

const TASK_PATH: Record<CartonOpenTaskType, (id: string) => string> = {
  PUTAWAY: WORKSPACE_PATHS.putawayTask,
  PICK: WORKSPACE_PATHS.pickingTask,
  // BE gửi id task lấy hàng cho kiểm thùng (phiên kiểm thùng là của task lấy hàng) — trạm kiểm thùng mở theo id đó
  CARTON_CHECK: WORKSPACE_PATHS.packingTask,
  CYCLE_COUNT: WORKSPACE_PATHS.cycleCount,
};

/** Link mở việc đang làm trên thùng (docs 20 BR-10: thùng bận); loại lạ / thiếu kho → null, chỉ hiện nhãn. */
export function openTaskHref(
  task: { type: string; id: string },
  warehouseCode: string | null | undefined,
): string | null {
  if (!warehouseCode || !isOpenTaskType(task.type)) return null;
  return ADMIN_ROUTES.warehouseMap.page(warehouseCode, TASK_PATH[task.type](task.id));
}

/** Trang chi tiết vị trí của thùng trong tab "Kho" của kho chứa thùng. */
export function cartonLocationHref(
  warehouseCode: string | null | undefined,
  locationCode: string | null | undefined,
): string | null {
  if (!warehouseCode || !locationCode) return null;
  // Thẳng trang chi tiết vị trí (thông số, tem, hàng + thùng đang nằm), không qua danh sách lọc theo mã
  return ADMIN_ROUTES.warehouseMap.page(
    warehouseCode,
    WORKSPACE_PATHS.locationDetail(locationCode),
  );
}

type MatchFields = {
  locationCode?: string | null;
  lotNumber?: string | null;
  receivedAt?: string | null;
  onHand?: number | null;
};
const up = (value?: string | null) => (value ?? "").toUpperCase();
/** Khoá so một dòng tồn với một thùng: vị trí, lô, thời điểm nhận, số cái (so khớp không phân biệt hoa thường như BE). */
const matchKey = (row: MatchFields, status: string) =>
  [
    up(row.locationCode),
    up(row.lotNumber),
    up(status),
    row.receivedAt ?? "",
    row.onHand ?? "",
  ].join("|");

/**
 * LPN của từng dòng "Tồn theo vị trí và lô" (docs 20 §4.1). ADR-0011: một dòng tồn = đúng một thùng, nhưng
 * `StockItemResponse` không trả LPN — nên ghép mỗi dòng với MỘT thùng cùng SKU, vị trí, lô, trạng thái tồn, thời điểm
 * nhận và số cái, lần lượt theo thứ tự. Các dòng khớp cùng khoá giống hệt nhau với người xem, nên gán thùng nào cũng
 * đúng. Dòng không ghép được (thùng ngoài trang đã tải) không có LPN.
 * shortcut: ghép theo dữ kiện, không theo khoá; BE trả `lpn` trong `StockItemResponse` thì đọc thẳng và bỏ hàm này.
 */
export function lpnOfStockRows(
  rows: readonly (MatchFields & { stockItemId: string; status?: string | null })[],
  cartons: readonly (MatchFields & {
    lpn: string;
    sku: string;
    stockStatuses: readonly string[];
  })[],
  sku: string,
): Map<string, string> {
  const pool = new Map<string, string[]>();
  for (const carton of cartons) {
    if (up(carton.sku) !== up(sku)) continue;
    // Thùng một SKU một lô nên chỉ có một trạng thái tồn; vẫn đăng ký theo từng trạng thái cho chắc
    for (const status of carton.stockStatuses) {
      const key = matchKey(carton, status);
      pool.set(key, [...(pool.get(key) ?? []), carton.lpn]);
    }
  }
  const used = new Set<string>();
  const result = new Map<string, string>();
  for (const row of rows) {
    const lpn = pool
      .get(matchKey(row, row.status ?? ""))
      ?.find((candidate) => !used.has(candidate));
    if (!lpn) continue;
    used.add(lpn);
    result.set(row.stockItemId, lpn);
  }
  return result;
}
