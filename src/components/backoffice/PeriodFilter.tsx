"use client";

import { useState } from "react";

import { FINANCE_PERIOD_PRESETS } from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { REPORTING_LIMITS } from "@/constants/reporting";

import { validateRange } from "@/lib/date-range";

import { DatePicker } from "@/components/shared/DatePicker";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

import type { FinancePeriodState } from "@/hooks/use-finance-period";
import type { DateRange, RangeError } from "@/lib/date-range";

const L = FINANCE_REPORT_LABELS.period;
const DATE_CLASS = "h-8 w-[9.5rem]";
const PRESET_OPTIONS = FINANCE_PERIOD_PRESETS.map((value) => ({ value, label: L.presets[value] }));

/** Câu báo lỗi của kỳ tuỳ chọn; dùng cả cho ô nhập chưa áp dụng và kỳ lấy từ URL. */
function periodErrorText(error: RangeError | null): string | null {
  if (error === "invalid") return L.invalid;
  if (error === "reversed") return L.reversed;
  if (error === "tooLong") return L.tooLong(REPORTING_LIMITS.maxRangeDays);
  return null;
}

/**
 * The one period picker of the finance pages and the reports (Hôm nay · Tuần này · Tháng này · Quý này · Tuỳ chọn). Tuỳ chọn
 * opens two date fields with "Áp dụng" and checks the 366 days before anything is written to the URL; a wrong period in an
 * old link is said here and nothing is asked of the server. `onChange`: a list under it goes back to its first page.
 */
export function PeriodFilter({
  state,
  onChange,
}: {
  state: FinancePeriodState;
  onChange?: () => void;
}) {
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
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          pill
          label={L.groupLabel}
          value={period.preset}
          onChange={(preset) => {
            setPreset(preset);
            onChange?.();
          }}
          options={PRESET_OPTIONS}
        />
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
              onClick={() => {
                setCustom(draft);
                onChange?.();
              }}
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
