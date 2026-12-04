/**
 * Lãi / lỗ vận chuyển — hàm thuần: kỳ theo tháng từ URL, tham số gửi BE (kỳ YYYY-MM, sắp xếp theo danh sách BE nhận), câu
 * "chưa ra giá".
 */

import { FREIGHT_PNL_LABELS as L, FREIGHT_PNL_LIMITS } from "@/constants/labels-freight-pnl";
import { ApiError } from "@/lib/api/error";
import { serverMessageOf } from "@/lib/api/error-message";
import { todayIso } from "@/lib/date-range";

import type { DateRange } from "@/lib/date-range";
import type { FreightPnlRow } from "./types";

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

export type MonthRangeError = keyof typeof L.range;

/** Bộ lọc của báo cáo — đúng tên tham số BE `GET /reports/freight-pnl`: `from` / `to` là THÁNG (YYYY-MM). */
export interface FreightPnlFilter {
  from: string;
  to: string;
  customerId?: string;
}

/**
 * Cột BE sắp xếp được (`FreightPnlReportController` SORT): khoá cột của bảng trùng tên trường BE. Không chọn cột = BE xếp
 * `margin,asc` (lỗ nặng nhất trước), ô trống luôn ở cuối.
 */
export const FREIGHT_PNL_SORTABLE: ReadonlySet<string> = new Set([
  "margin",
  "marginPercent",
  "shippingFeeCharged",
  "vehicleBudget",
  "contractSignedOn",
  "orderNumber",
]);

/** Tháng hiện tại (yyyy-MM) theo giờ Việt Nam. */
export function currentMonth(today: string = todayIso()): string {
  return today.slice(0, 7);
}

/** Ngày cuối của tháng yyyy-MM (2026-02 → 2026-02-28). */
export function lastDayOf(month: string): string {
  const [year, mon] = month.split("-").map(Number);
  const day = new Date(Date.UTC(year ?? 0, mon ?? 1, 0)).getUTCDate();
  return `${month}-${String(day).padStart(2, "0")}`;
}

function monthIndex(month: string): number {
  const [year, mon] = month.split("-").map(Number);
  return (year ?? 0) * 12 + (mon ?? 0);
}

/**
 * Kỳ đang xem: tháng trên URL, thiếu thì tháng này (giờ Việt Nam). Kỳ sai / ngược / quá 12 tháng trả lỗi để màn báo và
 * không gọi BE — không âm thầm đổi về mặc định.
 */
export function resolveMonths(
  fromMonth: string | null,
  toMonth: string | null,
  today?: string,
): { months: { from: string; to: string }; range: DateRange; error: MonthRangeError | null } {
  const fallback = currentMonth(today);
  const months = { from: fromMonth || fallback, to: toMonth || fallback };
  const range = { from: `${months.from}-01`, to: lastDayOf(months.to) };
  if (!MONTH.test(months.from) || !MONTH.test(months.to))
    return { months, range, error: "invalid" };
  const span = monthIndex(months.to) - monthIndex(months.from) + 1;
  if (span < 1) return { months, range, error: "reversed" };
  if (span > FREIGHT_PNL_LIMITS.maxMonths) return { months, range, error: "tooLong" };
  return { months, range, error: null };
}

/**
 * Tham số query (bỏ ô trống): kỳ theo tháng YYYY-MM (BE từ chối ngày), trang, và `sort` chỉ khi là cột BE nhận — vắng thì
 * BE xếp lỗ nặng nhất trước. Thứ tự là của BE, FE không xếp lại trong trang.
 */
export function freightPnlQuery(
  filter: FreightPnlFilter,
  paging: { page: number; size: number; sort?: string | undefined },
): URLSearchParams {
  const query = new URLSearchParams({ from: filter.from, to: filter.to });
  if (filter.customerId) query.set("customerId", filter.customerId);
  query.set("page", String(Math.max(0, paging.page)));
  query.set("size", String(paging.size));
  const [key = ""] = (paging.sort ?? "").split(",");
  if (paging.sort && FREIGHT_PNL_SORTABLE.has(key)) query.set("sort", paging.sort);
  return query;
}

/**
 * Lỗi của báo cáo bằng tiếng Việt: 400 kỳ sai (BE `refusal.report.freightPnl.period`) và 404 khách không còn — câu của BE
 * khi có, không thì câu riêng; null với lỗi khác (bảng tự báo).
 */
export function freightPnlErrorMessage(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  if (error.status === 400) return serverMessageOf(error) ?? L.periodRefused;
  if (error.code === "CUSTOMER_NOT_FOUND") return L.customerNotFound;
  return null;
}

/** Đơn lỗ vận chuyển: thu khách thấp hơn ngân sách xe. */
export function isLoss(row: Pick<FreightPnlRow, "margin">): boolean {
  return row.margin !== null && row.margin < 0;
}

/** Vì sao đơn chưa tính được lãi / lỗ, bằng tiếng Việt; null khi đã tính được. */
export function notPricedText(
  row: Pick<FreightPnlRow, "notPricedReason" | "vehicleBudget">,
): string | null {
  if (row.notPricedReason) return L.notPriced(L.notPricedReasons[row.notPricedReason]);
  return row.vehicleBudget === null ? L.noBudget : null;
}

/** Lý do "chưa ra giá" để giải thích dưới bảng (mã BE → câu tiếng Việt), bỏ "UNKNOWN". */
export function notPricedExplanations(): { code: string; text: string }[] {
  return Object.entries(L.notPricedReasons)
    .filter(([code]) => code !== "UNKNOWN")
    .map(([code, text]) => ({ code, text }));
}
