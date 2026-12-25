"use client";

import { useState } from "react";

import { REPORTING_LABELS, REPORTING_LIMITS } from "@/constants/reporting";

import { validateRange } from "@/lib/date-range";

import { DatePicker } from "@/components/shared/DatePicker";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

import type { DateRange } from "@/lib/date-range";

const L = REPORTING_LABELS;
const DATE_CLASS = "h-8 w-[9.5rem]";
const PRESET_OPTIONS = REPORTING_LIMITS.rangePresets.map((days) => ({
  value: String(days),
  label: L.presetDays(days),
}));

function errorMessage(range: DateRange): string | null {
  const error = validateRange(range);
  if (error === "invalid") return L.rangeInvalid;
  if (error === "reversed") return L.rangeReversed;
  if (error === "tooLong") return L.rangeTooLong(REPORTING_LIMITS.maxRangeDays);
  return null;
}

/**
 * Presets 7 / 30 / 90 days (`SegmentedControl`) plus a custom from/to, validated
 * against the BE limit before applying. Một hàng cao 32px — nhãn ngày chỉ cho screen reader.
 */
export function SalesRangeFilter({
  range,
  preset,
  onPreset,
  onRange,
}: {
  range: DateRange;
  preset: number | null;
  onPreset: (days: number) => void;
  onRange: (range: DateRange) => void;
}) {
  // Draft of the custom inputs; seeded from the applied range, re-seeded when it changes.
  const [draft, setDraft] = useState<DateRange>(range);
  const [seed, setSeed] = useState(range);
  if (seed.from !== range.from || seed.to !== range.to) {
    setSeed(range);
    setDraft(range);
  }
  const error = errorMessage(draft);
  const unchanged = draft.from === range.from && draft.to === range.to;
  const apply = () => {
    if (error === null) onRange(draft);
  };
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          pill
          label={L.rangeLabel}
          value={preset === null ? undefined : String(preset)}
          onChange={(days) => onPreset(Number(days))}
          options={PRESET_OPTIONS}
        />
        <Label htmlFor="sales-range-from" className="sr-only">
          {L.from}
        </Label>
        <DatePicker
          quickKind="past"
          id="sales-range-from"
          value={draft.from}
          aria-invalid={error !== null}
          onChange={(from) => setDraft({ ...draft, from })}
          className={DATE_CLASS}
        />
        <span className="text-ink-tertiary text-xs" aria-hidden>
          –
        </span>
        <Label htmlFor="sales-range-to" className="sr-only">
          {L.to}
        </Label>
        <DatePicker
          quickKind="past"
          id="sales-range-to"
          value={draft.to}
          aria-invalid={error !== null}
          onChange={(to) => setDraft({ ...draft, to })}
          className={DATE_CLASS}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={error !== null || unchanged}
          onClick={apply}
          className="h-8"
        >
          {L.apply}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
