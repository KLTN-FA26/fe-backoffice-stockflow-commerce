"use client";

import { Trash2 } from "lucide-react";

import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";
import { CONTRACT_FORM_LABELS } from "@/constants/labels-contract-form";

import { formatDate } from "@/lib/format/date";

import { DOC_CELL, DocumentTable } from "@/components/shared/DocumentTable";
import { RequiredMark } from "@/components/shared/FormField";
import { Button } from "@/components/ui/button";

import { BatchDeadlineField } from "./BatchDeadlineField";
import { DeliveryScheduleRow } from "./DeliveryScheduleRow";

import type { UseFormReturn } from "react-hook-form";
import type { DocumentTableColumn } from "@/components/shared/DocumentTable";
import type { ContractFormValues } from "../../sales-contract-form";
import type { CartonGap } from "../../sales-contract-rules";
import type { Order } from "../../types";

const T = CONTRACT_FORM_LABELS.delivery;
const D = CONTRACT_DRAFTING_LABELS.deadline;
/** Widths in rem: with one column per batch, the table is as wide as its batches need (four fit at 1366 px). */
const COLUMN_REM = { item: 10.5, ordered: 6.5, batch: 10, against: 8.5 };

/**
 * The delivery schedule as one table: products down, batches across, as in the pricing request's form. Each batch has one
 * date for the whole of it on the first row; each product says at the end of its row whether its batches add up.
 */
export function DeliveryScheduleTable({
  form,
  lines,
  gaps,
  batchIds,
  today,
  suggestedDates,
  prefilled,
  onRemove,
  onDateRejected,
}: {
  form: UseFormReturn<ContractFormValues>;
  lines: readonly Order["lines"][number][];
  gaps: readonly CartonGap[];
  batchIds: readonly string[];
  today: string;
  suggestedDates: readonly string[];
  /** The batches whose date the form filled in from `suggestedDates` when it opened. */
  prefilled?: ReadonlySet<number>;
  onRemove: (batch: number) => void;
  onDateRejected?: (key: string, focus: (() => void) | null) => void;
}) {
  const errors = form.formState.errors.deliverySchedule;
  // "Đợt giao cần ít nhất một dòng có thùng": about the batch as a whole, so it stands under its column.
  const batchErrors = batchIds.map(
    (_, batch) => errors?.[batch]?.lines?.message ?? errors?.[batch]?.lines?.root?.message,
  );
  const columns: DocumentTableColumn[] = [
    { key: "item", label: T.item, pinned: true },
    { key: "ordered", label: T.ordered, width: "w-26", align: "right" },
    ...batchIds.map((key, batch) => ({
      key,
      width: "w-40",
      label: (
        <span className="flex h-6 items-center justify-between gap-1">
          {T.batch(batch + 1)}
          {batchIds.length > 1 && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-ink-secondary size-6"
              aria-label={T.remove(batch + 1)}
              onClick={() => onRemove(batch)}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </Button>
          )}
        </span>
      ),
    })),
    { key: "against", label: T.against, width: "w-34", align: "right" },
  ];
  return (
    <DocumentTable
      caption={T.caption}
      columns={columns}
      minWidth={
        COLUMN_REM.item +
        COLUMN_REM.ordered +
        COLUMN_REM.against +
        COLUMN_REM.batch * batchIds.length
      }
    >
      <tbody className="divide-y divide-(--table-line)">
        <tr>
          <th scope="row" className={`${DOC_CELL.td} ${DOC_CELL.pinned} text-left font-normal`}>
            <span className="text-ink-primary flex min-h-9 items-center gap-1 font-medium">
              {D.label} <RequiredMark />
            </span>
            {suggestedDates.length > 0 && (
              <span className="text-ink-secondary block text-xs">
                {D.customerSuggested(suggestedDates.map(formatDate))}
              </span>
            )}
          </th>
          <td className={DOC_CELL.td} />
          {batchIds.map((key, batch) => (
            <td key={key} className={DOC_CELL.td}>
              <BatchDeadlineField
                form={form}
                index={batch}
                today={today}
                suggestedDay={prefilled?.has(batch) ? suggestedDates[batch] : null}
                onRejectedChange={(focus) => onDateRejected?.(key, focus)}
              />
            </td>
          ))}
          <td className={DOC_CELL.td} />
        </tr>
        {lines.map((line, index) => (
          <DeliveryScheduleRow
            key={line.lineId}
            form={form}
            line={line}
            index={index}
            batchIds={batchIds}
            gap={gaps.find((gap) => gap.orderLineId === line.lineId)}
          />
        ))}
        {batchErrors.some(Boolean) && (
          <tr>
            <td colSpan={2} />
            {batchIds.map((key, batch) => (
              <td key={key} className={DOC_CELL.td}>
                {batchErrors[batch] && <p className="text-danger text-xs">{batchErrors[batch]}</p>}
              </td>
            ))}
            <td />
          </tr>
        )}
      </tbody>
    </DocumentTable>
  );
}
