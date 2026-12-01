/** Lãi lỗ vận chuyển — hàm thuần: kỳ báo cáo từ URL, tham số gửi BE, tông màu chênh lệch, chữ % (VC-15). */

import { REPORTING_LIMITS } from "@/constants/reporting";

import { isValidIsoDay, presetRange } from "@/lib/date-range";
import { formatRatePercent } from "@/lib/format/number";

import { freightPnlFilterInputSchema } from "./schemas";

import type { DateRange } from "@/lib/date-range";
import type { FreightPnlFilter } from "./types";

const DASH = "—";

export type FreightPeriodError = "invalid" | "reversed" | "tooLong";

/**
 * Kỳ đang xem: ngày trên URL, thiếu thì 30 ngày gần nhất theo giờ Việt Nam (mặc định của BE R1). Kỳ sai / quá 366 ngày
 * không âm thầm đổi về mặc định mà trả lỗi để màn báo và không gọi BE (BE trả 400).
 */
export function resolveFreightPeriod(
  from: string | null,
  to: string | null,
  customerId: string | null,
  today?: string,
): { range: DateRange; filter: FreightPnlFilter | null; error: FreightPeriodError | null } {
  const fallback = presetRange(REPORTING_LIMITS.defaultRangeDays, today);
  const range = { from: from || fallback.from, to: to || fallback.to };
  const parsed = freightPnlFilterInputSchema.safeParse({
    ...range,
    ...(customerId ? { customerId } : {}),
  });
  if (parsed.success) return { range, filter: parsed.data, error: null };
  const error: FreightPeriodError =
    !isValidIsoDay(range.from) || !isValidIsoDay(range.to)
      ? "invalid"
      : range.from > range.to
        ? "reversed"
        : "tooLong";
  return { range, filter: null, error };
}

/** Tham số query của R1 (bỏ ô trống). */
export function freightPnlQuery(
  filter: FreightPnlFilter,
  paging: { page: number; size: number },
): URLSearchParams {
  const query = new URLSearchParams({ from: filter.from, to: filter.to });
  if (filter.customerId) query.set("customerId", filter.customerId);
  query.set("page", String(Math.max(0, paging.page)));
  query.set("size", String(paging.size));
  return query;
}

/** Tông của chênh lệch (phí phân bổ − cước): lỗ → danger, lãi → positive, hoà → neutral. */
export type MarginTone = "danger" | "positive" | "neutral";
export function marginTone(margin: number): MarginTone {
  if (margin < 0) return "danger";
  if (margin > 0) return "positive";
  return "neutral";
}

/** Chữ tô theo tông — chữ dùng thang `-ink` đủ tương phản (design-tokens §a11y), không dùng màu chấm. */
export const MARGIN_TEXT_CLASS: Record<MarginTone, string> = {
  danger: "text-danger",
  positive: "text-positive-ink",
  neutral: "text-ink-primary",
};

/** "12,5%" hoặc "—" khi BE không tính được (phí phân bổ bằng 0). */
export function marginPercentText(percent: number | null): string {
  return percent == null ? DASH : formatRatePercent(percent);
}
