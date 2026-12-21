/**
 * Xuất–nhập–tồn — hàm thuần: kỳ báo cáo từ URL, tham số gửi BE, chữ số lượng của một ô.
 */

import { STOCK_MOVEMENT_LABELS, STOCK_MOVEMENT_TYPES } from "@/constants/inventory";
import { REPORTING_LIMITS } from "@/constants/reporting";
import { presetRange, validateRange } from "@/lib/date-range";
import { formatNumber } from "@/lib/format/number";

import { STOCK_SUMMARY_LABELS as L } from "./labels";

import type { DateRange, RangeError } from "@/lib/date-range";
import type { StockMeasure } from "./types";

/** Loại biến động sổ kho (BE `movementType`) bằng tiếng Việt; mã BE mới chưa có trong constants thì hiện nguyên mã. */
export function movementTypeText(type: string | null | undefined): string {
  if (!type) return "—";
  const known = STOCK_MOVEMENT_TYPES.find((value) => value === type);
  return known ? STOCK_MOVEMENT_LABELS[known] : type;
}

/** Bộ lọc của báo cáo — đúng tên tham số BE `GET /reports/stock-summary` (và `/export`). */
export interface StockSummaryFilter {
  from: string;
  to: string;
  warehouseId?: string;
  customerId?: string;
  sku?: string;
  includeZero?: boolean;
}

/**
 * Kỳ đang xem: ngày trên URL, thiếu thì 30 ngày gần nhất theo giờ Việt Nam (mặc định của BE `ReportPeriod`). Khoảng
 * sai / quá 366 ngày không âm thầm đổi về mặc định mà trả lỗi để màn báo và không gọi BE (BE trả 400).
 */
export function resolvePeriod(
  from: string | null,
  to: string | null,
  today?: string,
): { range: DateRange; error: RangeError | null } {
  const fallback = presetRange(REPORTING_LIMITS.defaultRangeDays, today);
  const range = { from: from || fallback.from, to: to || fallback.to };
  return { range, error: validateRange(range) };
}

/** Câu cảnh báo của một kỳ không gửi được. */
export function periodErrorText(error: RangeError): string {
  return L.range[error];
}

/** Tham số query (bỏ ô trống); `page`/`size` chỉ cho bảng, `/export` lấy cả bộ lọc. */
export function stockSummaryQuery(
  filter: StockSummaryFilter,
  paging?: { page: number; size: number },
): URLSearchParams {
  const query = new URLSearchParams({ from: filter.from, to: filter.to });
  if (filter.warehouseId) query.set("warehouseId", filter.warehouseId);
  if (filter.customerId) query.set("customerId", filter.customerId);
  if (filter.sku) query.set("sku", filter.sku);
  if (filter.includeZero) query.set("includeZero", "true");
  if (paging) {
    query.set("page", String(Math.max(0, paging.page)));
    query.set("size", String(paging.size));
  }
  return query;
}

/**
 * "120" (cái — the unit is in the column header) và "10 thùng" (thùng trống khi BE không chia được thành thùng chẵn — xem
 * `cartonNote`).
 */
export function measureText(measure: StockMeasure): { units: string; cartons: string | null } {
  return {
    units: formatNumber(measure.units),
    cartons: measure.cartons == null ? null : L.cartons(formatNumber(measure.cartons)),
  };
}

/** Tên kho của dòng: "PREFIX · Tên", thiếu thì phần còn lại. */
export function warehouseLabel(row: {
  warehousePrefix?: string | null;
  warehouseName?: string | null;
}): string {
  return [row.warehousePrefix, row.warehouseName].filter(Boolean).join(" · ") || "—";
}
