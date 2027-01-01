import { cn } from "cn";

import { DOCUMENT_LABELS } from "@/constants/labels-document";
import { QUOTE_SUPPLEMENT_LABELS as L } from "@/constants/labels-quote-amendment";

import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { DOC_CELL, DOC_GROUP_CLASS } from "@/components/shared/DocumentTable";

import { SupplementRoleTag } from "./SupplementLineMarks";

import type { ReactNode } from "react";

export interface RemovedOrderLine {
  orderLineId: string;
  sku: string;
  cartons: number | null;
  /** Price of one piece on the order. */
  unitPrice: number | null;
  /** Its plate fee goes with it. */
  plateFeeRemoved?: boolean;
}

const STRUCK = "text-ink-secondary line-through";

/**
 * The order lines a supplementary quote takes off, last in the table of goods: struck through and without an amount, so
 * nobody adds them to the total. Needs the table's first four columns (no, item, quantity, price).
 */
export function SupplementRemovedRows({
  lines,
  columns,
  action,
}: {
  lines: readonly RemovedOrderLine[];
  /** How many columns the table has. */
  columns: number;
  /** What can be done with a removed line while the quote is being edited. */
  action?: (line: RemovedOrderLine) => ReactNode;
}) {
  if (lines.length === 0) return null;
  return (
    <tbody aria-label={L.removedTitle} className={DOC_GROUP_CLASS}>
      {lines.map((line) => (
        <tr key={line.orderLineId}>
          <td className={DOC_CELL.td} />
          <td className={DOC_CELL.td}>
            <span className="flex min-w-0 items-center gap-2">
              <del className={cn(STRUCK, DOC_CELL.code, "text-[0.8125rem] break-words")}>
                {line.sku}
              </del>
              <SupplementRoleTag role="REMOVE" />
            </span>
            {line.plateFeeRemoved && <span className={DOC_CELL.sub}>{L.plateFeeRemoved}</span>}
            {action?.(line)}
          </td>
          <td className={cn(DOC_CELL.td, DOC_CELL.number)}>
            {line.cartons != null && (
              <del className={STRUCK}>{DOCUMENT_LABELS.cartons(formatNumber(line.cartons))}</del>
            )}
          </td>
          <td className={cn(DOC_CELL.td, DOC_CELL.number)}>
            {line.unitPrice != null && (
              <del className={STRUCK}>
                {DOCUMENT_LABELS.perUnit(formatMoney(line.unitPrice, "VND"))}
              </del>
            )}
          </td>
          <td className={DOC_CELL.td} colSpan={columns - 4} />
        </tr>
      ))}
    </tbody>
  );
}
