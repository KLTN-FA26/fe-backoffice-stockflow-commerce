/**
 * Sort phía server của danh sách tồn theo SKU (BE `GET /inventory/items`, PR #556): cú pháp `property,direction`
 * (SortWhitelist — không dùng tiền tố "-"), chỉ các trường sku, onHand, available, lastMovementAt, oldestLotReceivedAt.
 * Trường khác hoặc chiều sai → BE 400; người không có `inventory-stock-items:READ` chỉ được sort theo sku (khác → 403).
 * Giá trị trên URL `sort` chính là chuỗi gửi BE; trống = mặc định của BE (sku tăng dần).
 */
import { INVENTORY_ITEM_COLUMNS as C } from "@/constants";

export type SortDir = "asc" | "desc";

/** Cột bảng → trường sort BE. Cột "Lô" sort theo ngày nhận của lô cũ nhất. */
const PROPERTY_OF: Readonly<Record<string, string>> = {
  [C.SKU]: "sku",
  [C.ON_HAND]: "onHand",
  [C.AVAILABLE]: "available",
  [C.LAST_MOVEMENT]: "lastMovementAt",
  [C.LOTS]: "oldestLotReceivedAt",
};

/** Cột sort được theo quyền: thiếu quyền đọc tồn → chỉ SKU. */
export function sortableColumns(canReadStock: boolean): readonly string[] {
  return canReadStock ? Object.keys(PROPERTY_OF) : [C.SKU];
}

/** Chuỗi URL / BE → cột + chiều đang sort (khoá đầu tiên). Chuỗi lạ / cột không được phép → không sort. */
export function parseItemSort(
  raw: string,
  canReadStock: boolean,
): { column: string; direction: SortDir } | null {
  const [property = "", dir = "asc"] = (raw.split(";")[0] ?? "").split(",").map((p) => p.trim());
  const column = Object.keys(PROPERTY_OF).find((key) => PROPERTY_OF[key] === property);
  if (!column || !sortableColumns(canReadStock).includes(column)) return null;
  if (dir !== "asc" && dir !== "desc") return null;
  return { column, direction: dir };
}

/** Cột + chiều → chuỗi gửi BE. SKU tăng dần là mặc định → trống (URL gọn). */
export function formatItemSort(column: string, direction: SortDir): string {
  const property = PROPERTY_OF[column];
  if (!property || (property === "sku" && direction === "asc")) return "";
  return `${property},${direction}`;
}

/** Chuỗi gửi BE, bỏ qua khi không hợp lệ / không được phép — tránh 400 / 403 vì URL cũ hay link gõ tay. */
export function itemSortParam(raw: string, canReadStock: boolean): string | undefined {
  const sort = parseItemSort(raw, canReadStock);
  return sort ? formatItemSort(sort.column, sort.direction) || undefined : undefined;
}
