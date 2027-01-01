"use client";

import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";

import { CartonPriceCell } from "./CartonPriceCell";
import {
  LINE_ACTION,
  LINE_BOX,
  LINE_CELL,
  LINE_FIGURE,
  LINE_SUB,
  LINE_SUB_TEXT,
} from "./line-cell-classes";
import { FloorCell } from "./LinePriceReference";
import { LinePrintComparison } from "./LinePrintComparison";
import { SuggestedPriceCell } from "./SuggestedPriceCell";
import { useQuoteLineState } from "./useQuoteLineState";

import type { QuoteFormValues, QuoteLine } from "@/features/quote/types";
import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { LinePriceCheck } from "./useLinePriceCheck";

const L = QUOTE_FORM_LABELS.lines;
const DASH = <span className="text-ink-tertiary">—</span>;

interface QuoteLineRowProps {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  /** The saved line (name, design, VAT) this row edits the price of. */
  saved: QuoteLine | undefined;
  check: LinePriceCheck;
  /** The quote this draft was drawn up again from (C13: its price of the same SKU). */
  previousQuoteId?: string | null;
  /** Supplement (flow audit 2026-12-03 §6.3): the line's role beside its name, the order's line before the change under it. */
  tag?: ReactNode;
  lead?: ReactNode;
  /** Shows the line's surcharge row (absent: it is on screen already). */
  onAddSurcharge?: () => void;
  /** Supplement: removes a KEEP line (absent: no such button). */
  onRemove?: () => void;
}

/**
 * The goods of one line: product, cartons (the pricing request's, read only), the carton price Sales type, and what it is
 * held against. Floor, suggestion and verdict come from the check of the whole draft (`useDraftPriceCheck`, one BE call).
 */
export function QuoteLineRow({
  form,
  index,
  saved,
  check,
  previousQuoteId,
  tag,
  lead,
  onAddSurcharge,
  onRemove,
}: QuoteLineRowProps) {
  const unitsPerCarton = saved?.unitsPerCarton ?? null;
  const { line, units, amount } = useQuoteLineState(form, index, unitsPerCarton, check.suggested);
  const sku = line?.sku ?? "";
  const name = saved?.designName ?? saved?.productName ?? null;
  const cartons = Number(line?.cartons);
  const lineNo = index + 1;

  return (
    <tr>
      <td className={LINE_CELL}>
        <span className={`${LINE_BOX} text-ink-secondary tabular-nums`}>{lineNo}</span>
      </td>
      <td className={`${LINE_CELL} min-w-0`}>
        {/* However long the name, its first line stands on the inputs' line (h-9). */}
        <span className="flex min-h-9 min-w-0 items-start gap-2 pt-2">
          <span
            className="text-ink-primary line-clamp-3 font-medium break-words"
            title={name ?? sku}
          >
            {name ?? sku}
          </span>
          {tag}
        </span>
        <span className={LINE_SUB_TEXT}>
          {/* The SKU breaks after a hyphen only, never with "-" opening a line (`break-all` did). */}
          {name && <span className={FACT_CODE_CLASS}>{sku}</span>}
          {name && unitsPerCarton && " · "}
          {unitsPerCarton && (
            <span className="whitespace-nowrap">{D.packing(formatNumber(unitsPerCarton))}</span>
          )}
        </span>
        {lead}
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0.5 empty:hidden">
          {onAddSurcharge && (
            <button
              type="button"
              className={LINE_ACTION}
              aria-label={`${D.surcharge.add} dòng ${lineNo}`}
              onClick={onAddSurcharge}
            >
              {D.surcharge.add}
            </button>
          )}
          {sku && <LinePrintComparison sku={sku} previousQuoteId={previousQuoteId} />}
          {onRemove && (
            <button
              type="button"
              className={LINE_ACTION}
              aria-label={L.remove(lineNo)}
              onClick={onRemove}
            >
              {D.removeLine}
            </button>
          )}
        </div>
      </td>
      <td className={LINE_CELL}>
        <span className={`${LINE_FIGURE} text-ink-primary`}>
          {cartons > 0 ? D.cartons(formatNumber(cartons)) : DASH}
        </span>
        {units !== null && (
          <span className={`${LINE_SUB} block`}>{D.units(formatNumber(units))}</span>
        )}
      </td>
      <td className={LINE_CELL}>
        <CartonPriceCell form={form} index={index} unitsPerCarton={unitsPerCarton} check={check} />
      </td>
      <td className={LINE_CELL}>
        <FloorCell check={check} />
      </td>
      <td className={LINE_CELL}>
        <SuggestedPriceCell form={form} index={index} check={check} />
      </td>
      <td className={LINE_CELL}>
        <span className={`${LINE_FIGURE} text-ink-secondary`}>
          {saved?.taxRate != null ? `${saved.taxRate}%` : DASH}
        </span>
      </td>
      <td className={LINE_CELL}>
        <span className={`${LINE_FIGURE} text-ink-primary font-medium`}>
          {amount !== null ? formatMoney(amount, "VND") : DASH}
        </span>
      </td>
    </tr>
  );
}
