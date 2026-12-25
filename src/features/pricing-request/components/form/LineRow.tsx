"use client";

import { Trash2 } from "lucide-react";

import { PRICING_REQUEST_FORM_LABELS as F } from "@/constants/labels-pricing-request-form";
import { formatNumber } from "@/lib/format";

import { Input } from "@/components/ui/input";
import { CELL } from "@/components/shared/column-helpers";

import { belowMoq } from "../../input-schemas";
import { evenSplit } from "../../selectors";

import type { PricingRequestFormValues } from "../../input-schemas";

type Line = PricingRequestFormValues["lines"][number];
const TD = "px-3 py-2";
const NUM = "font-[family-name:var(--font-mono)] tabular-nums";
const INPUT = `${NUM} h-9 text-right`;
const toInt = (value: string) => (value === "" ? 0 : Number(value.replace(/\D/g, "")));

/**
 * One line of the form: cartons (spread evenly over the batches when typed) and each batch's cartons (the line's
 * cartons follow their sum), so the two never disagree.
 */
export function LineRow({
  line,
  batchCount,
  error,
  onChange,
  onRemove,
}: {
  line: Line;
  batchCount: number;
  error?: string;
  onChange: (patch: Partial<Line>) => void;
  onRemove: () => void;
}) {
  return (
    <tr className="align-top">
      <td className={`${TD} ${CELL.sku} leading-9`}>{line.sku}</td>
      <td className={`${TD} text-ink-secondary text-[0.8125rem] leading-9`}>
        {line.productName ?? ""}
        {line.moq != null && (
          <span className="text-ink-tertiary block text-xs leading-4">{F.moq(line.moq)}</span>
        )}
        {belowMoq(line) && (
          <span className="text-warning-ink block text-xs leading-4">{F.belowMoq}</span>
        )}
      </td>
      <td className={`${TD} text-right ${CELL.number} leading-9`}>
        {formatNumber(line.unitsPerCarton)}
      </td>
      <td className={TD}>
        <Input
          className={INPUT}
          aria-label={`${F.col.cartons} ${line.sku}`}
          inputMode="numeric"
          value={line.cartons ? String(line.cartons) : ""}
          onChange={(event) => {
            const cartons = toInt(event.target.value);
            onChange({ cartons, batchCartons: evenSplit(cartons, batchCount) });
          }}
        />
        {error && (
          <p className="text-danger mt-1 text-xs" role="alert">
            {error}
          </p>
        )}
      </td>
      {batchCount > 1 &&
        Array.from({ length: batchCount }, (_, batch) => (
          <td key={batch} className={TD}>
            <Input
              className={INPUT}
              aria-label={`${F.col.batch(batch + 1)} ${line.sku}`}
              inputMode="numeric"
              // Empty at 0, as "Số thùng" is: a blank cell reads as "nothing typed", the same everywhere.
              value={line.batchCartons[batch] ? String(line.batchCartons[batch]) : ""}
              onChange={(event) => {
                const batchCartons = line.batchCartons.map((value, at) =>
                  at === batch ? toInt(event.target.value) : value,
                );
                // The line's cartons are the batches' sum (BE DeliveryBatchSplit rule 2): never typed twice.
                onChange({ batchCartons, cartons: batchCartons.reduce((sum, n) => sum + n, 0) });
              }}
            />
          </td>
        ))}
      <td className={`${TD} text-center`}>
        <button
          type="button"
          aria-label={F.removeLine(line.sku)}
          className="text-ink-tertiary hover:text-danger inline-flex size-9 items-center justify-center"
          onClick={onRemove}
        >
          <Trash2 className="size-4" aria-hidden />
        </button>
      </td>
    </tr>
  );
}
