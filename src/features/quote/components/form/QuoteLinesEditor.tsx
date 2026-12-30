"use client";

import { useWatch } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { feePlaces, skuKey } from "@/lib/domain/fee-places";

import { DOC_GROUP_CLASS, DocumentTable } from "@/components/shared/DocumentTable";

import { PlateFeeRow } from "./PlateFeeRow";
import { QUOTE_LINE_COLUMNS } from "./quote-line-columns";
import { QuoteLineGroup } from "./QuoteLineGroup";

import type { Quote, QuoteFormValues } from "@/features/quote/types";
import type { ReactNode } from "react";
import type { UseFieldArrayReturn, UseFormReturn } from "react-hook-form";
import type { DraftPriceCheck } from "./useLinePriceCheck";

/**
 * Goods and fees of the quote in ONE table (owner 30/12/2026; the PDF the customer gets does the same): each product with
 * its fees right under it, and in every row quantity × price = amount.
 * - Lines, SKUs and cartons are the pricing request's (HOP-DONG-API 2026-12-18 §6.2): Sales type the carton price.
 * - Plate fee (ADR-0021, 14 BR-17): the BE decides per SKU when the draft is saved. REQUIRED has an amount box (blank = the
 *   plate floor) and its own VAT (pricing plan §3); REFUSED and NOT_READY are read only. None can be added by hand.
 * - Surcharge (pricing plan §4): one amount per carton and the reason the customer reads, asked for from its line.
 * No shipping fee (owner 18/12/2026): the carton price includes delivery. A supplement passes `supplement`: what it does to
 * each order line, and the lines Sales removed, struck through at the end.
 */
export function QuoteLinesEditor({
  form,
  lines,
  quote,
  supplement,
  priceCheck,
}: {
  form: UseFormReturn<QuoteFormValues>;
  lines: UseFieldArrayReturn<QuoteFormValues, "lines">;
  quote: Quote;
  supplement?: {
    /** Beside the product of a line: what the supplement does with it. */
    tag: (index: number) => ReactNode;
    /** Under it: the order's line before the change. */
    lead: (index: number) => ReactNode;
    hidden: (index: number) => boolean;
    canRemove: (index: number) => boolean;
    removeLine: (index: number) => void;
    /** The lines taken off the order, as rows of this table. */
    removedRows: (columns: number) => ReactNode;
  } | null;
  /** The price check of the whole draft (one BE call, `useDraftPriceCheck`). */
  priceCheck: DraftPriceCheck;
}) {
  const saved = new Map(quote.lines.map((line) => [line.id, line]));
  const plateFees = useWatch({ control: form.control, name: "plateFees" }) ?? [];
  const plates = feePlaces(lines.fields, plateFees, supplement?.hidden);
  // The BE's plate fee decision per SKU, as of the last save (a draft's live check).
  const checks = quote.priceCheck?.plateFees ?? [];
  const checkOf = (sku: string) => checks.find((check) => skuKey(check.sku) === skuKey(sku));
  const checked = feePlaces(lines.fields, checks, supplement?.hidden);

  return (
    <DocumentTable
      caption={QUOTE_FORM_LABELS.lines.caption}
      columns={QUOTE_LINE_COLUMNS}
      minWidth="min-w-[64rem]"
    >
      {lines.fields.map((field, index) =>
        supplement?.hidden(index) ? null : (
          <QuoteLineGroup
            key={field.id}
            form={form}
            index={index}
            saved={saved.get(form.getValues(`lines.${index}.lineId`))}
            check={priceCheck.lineAt(index)}
            plates={plates.ofLine.get(index) ?? []}
            plateCheck={checked.ofLine.has(index) ? checkOf(field.sku) : undefined}
            previousQuoteId={quote.requotedFrom?.quoteId}
            tag={supplement?.tag(index)}
            lead={supplement?.lead(index)}
            onRemove={supplement?.canRemove(index) ? () => supplement.removeLine(index) : undefined}
          />
        ),
      )}
      {/* A fee whose SKU is no longer on the quote stays in sight until the next save drops it. */}
      {plates.rest.length > 0 && (
        <tbody className={DOC_GROUP_CLASS}>
          {plates.rest.map((plate) => {
            const sku = plateFees[plate]?.sku ?? "";
            return (
              <PlateFeeRow
                key={plate}
                form={form}
                index={plate}
                sku={sku}
                check={checkOf(sku)}
                named
              />
            );
          })}
        </tbody>
      )}
      {supplement?.removedRows(QUOTE_LINE_COLUMNS.length)}
    </DocumentTable>
  );
}
