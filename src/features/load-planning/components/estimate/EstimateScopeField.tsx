"use client";

import { useId } from "react";

import { LOAD_ESTIMATE_SCOPE_LABELS as L } from "@/constants/labels-order";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";

import type { EstimateBatch } from "../../estimate-types";

/** Trạng thái đợt mà BE nhận ước tính: chưa bàn giao thùng nào và chưa đóng (HOP-DONG-API-2 §C4, docs 17 §5.5). */
const ESTIMABLE_BATCH_STATES: readonly string[] = ["AWAITING_STOCK", "READY"];

export function isEstimableBatch(batch: Pick<EstimateBatch, "state">): boolean {
  return ESTIMABLE_BATCH_STATES.includes(batch.state);
}

function stateReason(state: string): string {
  const reasons: Readonly<Record<string, string>> = L.notEligible;
  return L.notEligibleReason(reasons[state] ?? L.notEligible.UNKNOWN);
}

/**
 * "Ước tính cho: Cả đơn / Đợt N" (HOP-DONG-API-2 §C4 LE1/LE2, E-BO10). Đợt đã bàn giao thùng (Đang giao, Đã giao) hoặc đã
 * đóng vẫn hiện để người xem hiểu lịch giao, nhưng không chọn được và nêu lý do — BE từ chối các đợt đó (409
 * LOAD_ESTIMATE_BATCH_NOT_ELIGIBLE). `value` null = cả đơn.
 */
export function EstimateScopeField({
  batches,
  value,
  onChange,
}: {
  batches: readonly EstimateBatch[];
  value: string | null;
  onChange: (batchId: string | null) => void;
}) {
  const baseId = useId();
  const name = `${baseId}-scope`;
  return (
    <fieldset className="space-y-1.5">
      <legend className={FIELD_LABEL_CLASS}>{L.legend}</legend>
      <label className="flex cursor-pointer items-center gap-2">
        <input
          type="radio"
          name={name}
          checked={value === null}
          onChange={() => onChange(null)}
          className="accent-brand"
        />
        <span className="text-ink-primary text-[0.8125rem]">{L.wholeOrder}</span>
      </label>
      {batches.map((batch) => {
        const eligible = isEstimableBatch(batch);
        const reasonId = `${baseId}-${batch.batchId}-reason`;
        return (
          <div key={batch.batchId}>
            <label
              className={`flex items-center gap-2 ${eligible ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}
            >
              <input
                type="radio"
                name={name}
                checked={value === batch.batchId}
                disabled={!eligible}
                aria-describedby={eligible ? undefined : reasonId}
                onChange={() => onChange(batch.batchId)}
                className="accent-brand"
              />
              <span className="text-ink-primary text-[0.8125rem]">{L.batch(batch.seq)}</span>
            </label>
            {!eligible && (
              <p id={reasonId} className="text-ink-tertiary pl-6 text-xs">
                {stateReason(batch.state)}
              </p>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
