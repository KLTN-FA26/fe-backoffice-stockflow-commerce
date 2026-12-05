/** Báo cáo kế toán — hàm thuần: kỳ báo cáo, tham số gửi BE (bảng và `/export` dùng CHUNG một bộ lọc). */

import { todayIso, validateRange } from "@/lib/date-range";

import type { DateRange, RangeError } from "@/lib/date-range";

export type PeriodError = RangeError | "future";

/** Mặc định của BE `AccountingReportService`: từ ngày 1 tháng này đến hôm nay (giờ Việt Nam). */
export function monthToDate(today: string = todayIso()): DateRange {
  return { from: `${today.slice(0, 8)}01`, to: today };
}

/**
 * Kỳ đang xem: ngày trên URL, thiếu thì tháng này. Kỳ sai, quá 366 ngày hoặc kết thúc sau hôm nay không gửi BE (BE trả
 * 400) mà trả lỗi để màn báo — không âm thầm đổi kỳ.
 */
export function resolvePeriod(
  from: string | null | undefined,
  to: string | null | undefined,
  today: string = todayIso(),
): { range: DateRange; error: PeriodError | null } {
  const fallback = monthToDate(today);
  const range = { from: from || fallback.from, to: to || fallback.to };
  const error = validateRange(range) ?? (range.to > today ? "future" : null);
  return { range, error };
}

/** Bộ lọc Sổ thu tiền — đúng tên tham số BE. */
export interface ReceiptsBookFilter {
  from: string;
  to: string;
  customerId?: string;
  status?: string;
}

/** Bộ lọc Sổ công nợ — khách bắt buộc. */
export interface CustomerLedgerFilter {
  customerId: string;
  from: string;
  to: string;
}

/** Bộ lọc Tuổi nợ — tính đến hôm nay, chỉ lọc khách. */
export interface AgeingFilter {
  customerId?: string;
}

export interface Paging {
  page: number;
  size: number;
}

/** Tham số query, bỏ ô trống; `page` / `size` chỉ cho bảng — `/export` nhận đúng phần lọc còn lại. */
export function reportQuery(
  filter: Readonly<Record<string, string | undefined>>,
  paging?: Paging,
): URLSearchParams {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filter)) if (value) query.set(key, value);
  if (paging) {
    query.set("page", String(Math.max(0, paging.page)));
    query.set("size", String(paging.size));
  }
  return query;
}
