"use client";

import { useWatch } from "react-hook-form";

import { QUOTE_SUPPLEMENT_LABELS } from "@/constants/labels-quote-amendment";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { feePlaces, skuKey } from "@/lib/domain/fee-places";
import { formatMoney } from "@/lib/format/money";

import { formLineAmount } from "@/features/quote/carton-price";
import { plateFeeAmount } from "@/features/quote/plate-work-selectors";
import { cartonSurchargeAmount } from "@/features/quote/pricing-selectors";
import { previewTotals } from "@/features/quote/selectors";

import {
  DocumentTotal,
  DocumentTotalNote,
  DocumentTotals,
} from "@/components/shared/DocumentSheet";

import type { UseFormReturn } from "react-hook-form";
import type { PreviewItem } from "@/features/quote/selectors";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

const T = QUOTE_FORM_LABELS.totals;

/**
 * What the quote comes to as typed, the last thing on the sheet: goods = Σ cartons × carton price (F3; a blank price counts
 * at the suggestion it is saved at), the fees (plate fees - a required one left blank counts at the plate floor, as the BE
 * saves it - and surcharges), the VAT of each item at the rate the BE filled at the last save, and the grand total. Nothing is guessed: a line without a price leaves the goods unsaid, an item without
 * a rate leaves the tax to the save. A line taken off a supplement counts for nothing, as in the save: the total is always
 * the sum of the rows on the page. No shipping fee: the carton price includes delivery (owner 18/12/2026). The official
 * figures are the BE's.
 */
export function QuoteTotalsPreview({
  form,
  quote,
  suggestedOf = () => null,
  hidden = () => false,
  orderTotalBefore = null,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote?: Quote;
  /** The BE's suggested carton price of line `index`: a blank price is saved at it (ADR-0021). */
  suggestedOf?: (index: number) => number | null;
  /** A line taken off the quote and off the page (a supplement's). */
  hidden?: (index: number) => boolean;
  /** Supplement: what the order comes to without it. */
  orderTotalBefore?: number | null;
}) {
  const [lines, plateFees] = useWatch({ control: form.control, name: ["lines", "plateFees"] });
  const saved = new Map(quote?.lines.map((line) => [line.sku, line]) ?? []);
  const lineRate = (sku: string) => saved.get(sku)?.taxRate ?? null;
  const items: (PreviewItem | null)[] = (lines ?? []).flatMap((line, index) => {
    if (hidden(index)) return [];
    const sku = line.sku?.trim().toUpperCase() ?? "";
    const amount = formLineAmount(line, suggestedOf(index));
    return [amount === null ? null : { amount, taxRate: lineRate(sku) }];
  });
  // Pricing plan §4: a line's surcharge per carton is a CARTON_SURCHARGE fee at the goods line's VAT (BE `CartonSurcharge`).
  const surcharges: PreviewItem[] = (lines ?? []).flatMap((line, index) => {
    if (hidden(index)) return [];
    const amount = cartonSurchargeAmount(line.cartonSurchargePerCarton, line.cartons);
    const sku = line.sku?.trim().toUpperCase() ?? "";
    return amount !== null && sku ? [{ amount, taxRate: lineRate(sku) }] : [];
  });
  // Pricing plan §3: the plate fee's own rate as typed; empty → the rate the BE filled at the last save, if any.
  const plateRate = (typed: string | undefined, sku: string) =>
    typed && Number.isFinite(Number(typed)) ? Number(typed) : feeRate("PLATE_FEE", sku);
  const feeRate = (kind: "PLATE_FEE", sku: string) =>
    quote?.fees.find((fee) => fee.kind === kind && fee.sku === sku)?.taxRate ?? null;
  const places = feePlaces(lines ?? [], plateFees ?? [], hidden);
  const onPage = new Set([...places.rest, ...[...places.ofLine.values()].flat()]);
  const checks = new Map(quote?.priceCheck?.plateFees.map((fee) => [skuKey(fee.sku), fee]) ?? []);
  const plates: PreviewItem[] = (plateFees ?? []).flatMap((fee, index) => {
    const amount = onPage.has(index) && plateFeeAmount(fee.amount, checks.get(skuKey(fee.sku)));
    return amount ? [{ amount, taxRate: plateRate(fee.taxRate, fee.sku) }] : [];
  });
  const fees = [...plates, ...surcharges];
  const priced = items.length > 0 && items.every((item) => item !== null);
  const known = items.filter((item): item is PreviewItem => item !== null);
  const totals = previewTotals(known, fees);
  const taxKnown = priced && [...known, ...fees].every((item) => item.taxRate != null);
  const money = (value: number) => formatMoney(value, "VND");

  return (
    <DocumentTotals label={T.title} live>
      <DocumentTotal label={T.subtotal} muted={!priced}>
        {priced ? money(totals.subtotal) : T.notPriced}
      </DocumentTotal>
      <DocumentTotal label={T.fees}>{money(totals.fees)}</DocumentTotal>
      <DocumentTotal label={T.tax} muted={!taxKnown}>
        {taxKnown ? money(totals.tax) : T.taxOnSave}
      </DocumentTotal>
      <DocumentTotal
        label={T.total}
        strong
        muted={!taxKnown}
        notes={
          orderTotalBefore != null && (
            <DocumentTotalNote>
              {QUOTE_SUPPLEMENT_LABELS.totalBefore(money(orderTotalBefore))}
            </DocumentTotalNote>
          )
        }
      >
        {taxKnown ? money(totals.total) : "—"}
      </DocumentTotal>
    </DocumentTotals>
  );
}
