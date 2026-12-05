"use client";

import { useState } from "react";
import { cn } from "cn";

import { FINANCE_PERIOD_PRESETS } from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { REPORTING_LIMITS } from "@/constants/reporting";

import { validateRange } from "@/lib/date-range";

import { DatePicker } from "@/components/shared/DatePicker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

import type { RangeError, DateRange } from "@/lib/date-range";
import type { FinancePeriodState } from "./useFinancePeriod";

const L = FINANCE_REPORT_LABELS.period;
const DATE_CLASS = "h-8 w-[9.5rem]";

/** Câu báo lỗi của kỳ tuỳ chọn; dùng cả cho ô nhập chưa áp dụng và kỳ lấy từ URL. */
export function periodErrorText(error: RangeError | null): string | null {
  if (error === "invalid") return L.invalid;
  if (error === "reversed") return L.reversed;
  if (error === "tooLong") return L.tooLong(REPORTING_LIMITS.maxRangeDays);
  return null;
}

/**
 * Bộ lọc kỳ dùng chung (Hôm nay · Tuần này · Tháng này · Quý này · Tuỳ chọn). Tuỳ chọn mở hai ô ngày + "Áp dụng", kiểm
 * 366 ngày trước khi ghi lên URL. Kỳ sai từ URL (link cũ) hiện lỗi ngay, không gọi BE.
 */
export function PeriodFilter({ state }: { state: FinancePeriodState }) {
  const { period, setPreset, setCustom } = state;
  const [draft, setDraft] = useState<DateRange>(period.range);
  const [seed, setSeed] = useState(period.range);
  if (seed.from !== period.range.from || seed.to !== period.range.to) {
    setSeed(period.range);
    setDraft(period.range);
  }
  const custom = period.preset === "custom";
  const draftError = custom ? validateRange(draft) : null;
  const unchanged = draft.from === period.range.from && draft.to === period.range.to;
  const message = periodErrorText(custom ? draftError : null);
  return (
    <div className="flex flex-col gap-1">
      <div role="group" aria-label={L.groupLabel} className="flex flex-wrap items-center gap-2">
        <div className="bg-bg-muted inline-flex h-8 items-center gap-0.5 rounded-[var(--r-md)] p-0.5">
          {FINANCE_PERIOD_PRESETS.map((preset) => (
            <Button
              key={preset}
              type="button"
              variant="ghost"
              aria-pressed={period.preset === preset}
              onClick={() => setPreset(preset)}
              className={cn(
                "text-ink-secondary hover:text-ink-primary h-7 rounded-[var(--r-sm)] px-2.5 text-[0.8125rem] font-medium hover:bg-transparent",
                period.preset === preset && "bg-bg-surface text-ink-primary shadow-[var(--sh-sm)]",
              )}
            >
              {L.presets[preset]}
            </Button>
          ))}
        </div>
        {custom && (
          <>
            <Label htmlFor="finance-period-from" className="sr-only">
              {L.from}
            </Label>
            <DatePicker
              quickKind="past"
              id="finance-period-from"
              value={draft.from}
              aria-invalid={draftError !== null}
              onChange={(from) => setDraft({ ...draft, from })}
              className={DATE_CLASS}
            />
            <span className="text-ink-tertiary text-xs" aria-hidden>
              –
            </span>
            <Label htmlFor="finance-period-to" className="sr-only">
              {L.to}
            </Label>
            <DatePicker
              quickKind="past"
              id="finance-period-to"
              value={draft.to}
              aria-invalid={draftError !== null}
              onChange={(to) => setDraft({ ...draft, to })}
              className={DATE_CLASS}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8"
              disabled={draftError !== null || unchanged}
              onClick={() => setCustom(draft)}
            >
              {L.apply}
            </Button>
          </>
        )}
      </div>
      {message && (
        <p role="alert" className="text-danger text-xs">
          {message}
        </p>
      )}
    </div>
  );
}
