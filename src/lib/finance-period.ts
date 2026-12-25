/**
 * Kỳ của các màn tài chính (duyệt 05/12/2026): Hôm nay · Tuần này · Tháng này · Quý này · Tuỳ chọn. Mọi ngày là
 * `yyyy-MM-dd` giờ Việt Nam (Asia/Ho_Chi_Minh), gồm cả hai đầu. Tuần bắt đầu từ thứ Hai; mọi kỳ có sẵn kết thúc HÔM NAY
 * (kỳ đang chạy, không kéo dài tới cuối tuần / tháng / quý). Tuỳ chọn tối đa 366 ngày như BE
 * (`GET /reports/finance/overview` → 400 VALIDATION_FAILED).
 */

import { FINANCE_PERIOD_PRESETS } from "@/constants/finance-report";

import { todayIso, validateRange } from "@/lib/date-range";

import type { FinancePeriodPreset } from "@/constants/finance-report";
import type { DateRange, RangeError } from "@/lib/date-range";

const DAY_MS = 86_400_000;

function parts(iso: string): { year: number; month: number; weekday: number } {
  const date = new Date(`${iso}T00:00:00Z`);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, weekday: date.getUTCDay() };
}

const pad = (value: number) => String(value).padStart(2, "0");

/** Ngày đầu tuần (thứ Hai) chứa `iso`. */
export function startOfWeek(iso: string): string {
  const { weekday } = parts(iso);
  const sinceMonday = (weekday + 6) % 7;
  return new Date(Date.parse(`${iso}T00:00:00Z`) - sinceMonday * DAY_MS).toISOString().slice(0, 10);
}

/** Ngày 1 của tháng chứa `iso`. */
export function startOfMonth(iso: string): string {
  const { year, month } = parts(iso);
  return `${year}-${pad(month)}-01`;
}

/** Ngày 1 của quý chứa `iso` (quý bắt đầu tháng 1, 4, 7, 10). */
export function startOfQuarter(iso: string): string {
  const { year, month } = parts(iso);
  return `${year}-${pad(Math.floor((month - 1) / 3) * 3 + 1)}-01`;
}

/** Khoảng ngày của một kỳ có sẵn, kết thúc hôm nay. */
export function presetPeriodRange(
  preset: Exclude<FinancePeriodPreset, "custom">,
  today: string = todayIso(),
): DateRange {
  if (preset === "today") return { from: today, to: today };
  if (preset === "week") return { from: startOfWeek(today), to: today };
  if (preset === "month") return { from: startOfMonth(today), to: today };
  return { from: startOfQuarter(today), to: today };
}

export interface FinancePeriod {
  readonly preset: FinancePeriodPreset;
  readonly range: DateRange;
  /** Tuỳ chọn sai (ngày không có thật, từ > đến, quá 366 ngày) → không gửi BE, màn báo lỗi. */
  readonly error: RangeError | null;
}

const isPreset = (value: string | null): value is FinancePeriodPreset =>
  FINANCE_PERIOD_PRESETS.some((preset) => preset === value);

/**
 * Giá trị trên URL (`period`, `from`, `to`) → kỳ đang dùng. Không có gì → Tháng này (mặc định đã duyệt). Có `from` / `to`
 * mà không có `period` → Tuỳ chọn (link từ danh sách drill-down, link cũ của báo cáo chỉ mang ngày). `period=custom` thiếu ngày →
 * lỗi "ngày không hợp lệ" thay vì lặng lẽ đổi sang kỳ khác.
 */
export function resolveFinancePeriod(
  period: string | null,
  from: string | null,
  to: string | null,
  today: string = todayIso(),
  maxDays?: number,
): FinancePeriod {
  const preset: FinancePeriodPreset = isPreset(period) ? period : from || to ? "custom" : "month";
  if (preset !== "custom") return { preset, range: presetPeriodRange(preset, today), error: null };
  // Before 25/12 two reports wrote each end alone: such a link keeps its day and runs from the 1st of that month, or to today
  const other =
    period === null ? { from: startOfMonth(to || today), to: today } : { from: "", to: "" };
  const range = { from: from || other.from, to: to || other.to };
  return { preset, range, error: validateRange(range, maxDays) };
}

/** Kỳ gửi BE; `null` khi kỳ tuỳ chọn không hợp lệ (không gọi BE). */
export function periodRangeOrNull(period: FinancePeriod): DateRange | null {
  return period.error === null ? period.range : null;
}
