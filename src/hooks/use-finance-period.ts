"use client";

import { parseAsString, useQueryStates } from "nuqs";

import { FINANCE_PERIOD_URL_KEYS } from "@/constants/finance-report";
import { REPORTING_LIMITS } from "@/constants/reporting";

import { periodRangeOrNull, presetPeriodRange, resolveFinancePeriod } from "@/lib/finance-period";

import type { FinancePeriodPreset } from "@/constants/finance-report";
import type { DateRange } from "@/lib/date-range";
import type { FinancePeriod } from "@/lib/finance-period";

const PARSERS = {
  period: parseAsString,
  from: parseAsString,
  to: parseAsString,
};

export interface FinancePeriodState {
  period: FinancePeriod;
  /** Khoảng gửi BE; `null` khi kỳ tuỳ chọn không hợp lệ. */
  range: DateRange | null;
  /** Số ngày tối đa của kỳ tuỳ chọn. */
  maxDays: number;
  setPreset: (preset: FinancePeriodPreset) => void;
  setCustom: (range: DateRange) => void;
}

/**
 * Kỳ của một trang tài chính hay báo cáo trên URL (nuqs, `period` / `from` / `to`) — dùng chung mọi khối của trang, F5 và link gửi đồng
 * nghiệp giữ nguyên. Không có gì trên URL = Tháng này (mặc định đã duyệt 05/12), URL chỉ ghi khi người dùng chọn.
 * Chọn "Tuỳ chọn" giữ lại khoảng đang xem để sửa tiếp. `urlKeys`: tên khoá khác, khi địa chỉ đó đã dùng ba tên trên cho việc khác;
 * `maxDays`: giới hạn của đầu API, khi khác 366 ngày của các báo cáo.
 */
export function useFinancePeriod({
  urlKeys = FINANCE_PERIOD_URL_KEYS,
  maxDays = REPORTING_LIMITS.maxRangeDays,
}: { urlKeys?: Record<keyof typeof PARSERS, string>; maxDays?: number } = {}): FinancePeriodState {
  const [q, setQ] = useQueryStates(PARSERS, { urlKeys });
  const period = resolveFinancePeriod(q.period, q.from, q.to, undefined, maxDays);
  return {
    period,
    range: periodRangeOrNull(period),
    maxDays,
    setPreset: (preset) => {
      if (preset === "custom") {
        const base = period.error === null ? period.range : presetPeriodRange("month");
        void setQ({ period: "custom", from: base.from, to: base.to });
      } else void setQ({ period: preset === "month" ? null : preset, from: null, to: null });
    },
    setCustom: (range) => void setQ({ period: "custom", from: range.from, to: range.to }),
  };
}
