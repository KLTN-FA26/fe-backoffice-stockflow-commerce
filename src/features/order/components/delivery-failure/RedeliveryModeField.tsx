"use client";

import { useId } from "react";

import { REDELIVERY_LABELS } from "@/constants";

import { SegmentedControl } from "@/components/shared/SegmentedControl";

import { formatWindowRange } from "../../delivery-window-rules";
import { FormFieldError } from "../FormFieldError";

import type { DeliveryFailureCase } from "../../delivery-failure-schemas";
import type { RedeliveryMode } from "../../redelivery-schemas";

const D = REDELIVERY_LABELS.decide;

/**
 * "Cách giao lại" (§2.C): hai giá trị, hiện sẵn (SegmentedControl — UX audit R2). "Giao kèm đợt sau" chỉ khi BE cho
 * (`decisionOptions` có `WITH_NEXT_BATCH` và có `nextBatch`); đợt đi kèm CHỈ hiển thị — đúng `nextBatch` của ca, không cho
 * chọn đợt khác.
 */
export function RedeliveryModeField({
  value,
  nextBatch,
  error,
  onChange,
}: {
  value: RedeliveryMode;
  nextBatch: DeliveryFailureCase["nextBatch"];
  error: string | undefined;
  onChange: (mode: RedeliveryMode) => void;
}) {
  const labelId = useId();
  const errorId = `${labelId}-error`;
  const options = [
    { value: "OWN_TRIP" as const, label: REDELIVERY_LABELS.modes.OWN_TRIP },
    ...(nextBatch
      ? [
          {
            value: "WITH_NEXT_BATCH" as const,
            label: REDELIVERY_LABELS.actions.WITH_NEXT_BATCH(nextBatch.seq),
          },
        ]
      : []),
  ];
  return (
    <div className="grid gap-1.5">
      <p id={labelId} className="text-ink-secondary text-xs font-medium">
        {D.mode}
      </p>
      <SegmentedControl
        value={value}
        onChange={onChange}
        options={options}
        labelledBy={labelId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {value === "WITH_NEXT_BATCH" && nextBatch && (
        <p className="text-[0.8125rem]">
          <span className="text-ink-secondary">{D.batch}: </span>
          <span className="text-ink-primary tabular-nums">
            {D.batchValue(
              nextBatch.seq,
              formatWindowRange(nextBatch.windowStart, nextBatch.windowEnd),
            )}
          </span>
        </p>
      )}
      <FormFieldError id={errorId} message={error} />
    </div>
  );
}
