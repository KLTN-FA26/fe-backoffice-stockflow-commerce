"use client";

import { cn } from "cn";

import { CONTRACT_FORM_LABELS } from "@/constants/labels-contract-form";
import { DOCUMENT_LABELS } from "@/constants/labels-document";

import { formatNumber } from "@/lib/format/number";

import { DOC_CELL } from "@/components/shared/DocumentTable";
import { FORM_INPUT_CLASS } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormValues } from "../../sales-contract-form";
import type { CartonGap } from "../../sales-contract-rules";
import type { Order } from "../../types";

const T = CONTRACT_FORM_LABELS.delivery;

/** What the batches of one product come to against the order: "Đủ", or by how many cartons they are off (14 BR-23). */
function against(diff: number): string {
  if (diff === 0) return T.even;
  return diff < 0 ? T.short(formatNumber(-diff)) : T.over(formatNumber(diff));
}

/**
 * One product of the delivery table: how many cartons the order has, how many each batch takes, and whether they add up.
 * F-04.2: shown while typing, only as an early word: the BE still checks (`DELIVERY_SCHEDULE_INVALID`).
 */
export function DeliveryScheduleRow({
  form,
  line,
  index,
  batchIds,
  gap,
}: {
  form: UseFormReturn<ContractFormValues>;
  line: Order["lines"][number];
  index: number;
  /** Keys of the batches, one column each. */
  batchIds: readonly string[];
  gap: CartonGap | undefined;
}) {
  const orderedId = `line-${index}-ordered`;
  const errors = form.formState.errors.deliverySchedule;
  return (
    <tr>
      <th scope="row" className={cn(DOC_CELL.td, DOC_CELL.pinned, "text-left font-normal")}>
        {/* min-h-9: the name stands on the line of its boxes; a long one wraps. */}
        <span className={cn(DOC_CELL.name, "flex min-h-9 items-center")}>
          {line.designName ?? line.sku}
        </span>
        {line.designName && (
          <span className={cn(DOC_CELL.sub, DOC_CELL.code, "mt-0 break-words")}>{line.sku}</span>
        )}
      </th>
      <td id={orderedId} className={cn(DOC_CELL.td, DOC_CELL.number, "leading-9")}>
        {DOCUMENT_LABELS.cartons(formatNumber(line.cartons ?? 0))}
      </td>
      {batchIds.map((batchId, batch) => {
        const id = `batch-${batch}-line-${index}`;
        const message = errors?.[batch]?.lines?.[index]?.cartons?.message;
        return (
          <td key={batchId} className={DOC_CELL.td}>
            <Input
              {...form.register(`deliverySchedule.${batch}.lines.${index}.cartons`)}
              id={id}
              aria-label={T.cartonsOf(batch + 1, line.sku)}
              aria-invalid={message ? true : undefined}
              // BO-UX-29: each box is read with the cartons of its line on the order.
              aria-describedby={[message ? `${id}-error` : null, orderedId]
                .filter(Boolean)
                .join(" ")}
              inputMode="numeric"
              autoComplete="off"
              className={`${FORM_INPUT_CLASS} text-right tabular-nums`}
            />
            {message && (
              <p id={`${id}-error`} className="text-danger mt-1 text-xs">
                {message}
              </p>
            )}
          </td>
        );
      })}
      <td
        aria-live="polite"
        className={cn(
          DOC_CELL.td,
          DOC_CELL.number,
          "leading-9",
          gap && gap.diff !== 0 ? "text-danger font-medium" : "text-ink-secondary",
        )}
      >
        {gap && against(gap.diff)}
      </td>
    </tr>
  );
}
