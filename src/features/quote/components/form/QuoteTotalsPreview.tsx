"use client";

import { useWatch } from "react-hook-form";

import { QUOTE_SUPPLEMENT_LABELS } from "@/constants/labels-quote-amendment";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { formatMoney } from "@/lib/format/money";

import { previewTotals } from "@/features/quote/selectors";
import { typedMoney } from "@/features/quote/typed-money";

import {
  DocumentTotal,
  DocumentTotalNote,
  DocumentTotals,
} from "@/components/shared/DocumentTotals";

import type { UseFormReturn } from "react-hook-form";
import type { PreviewItem } from "@/features/quote/selectors";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

const T = QUOTE_FORM_LABELS.totals;

/**
 * What the quote comes to as typed (`typedMoney`), the last thing on the sheet: goods, fees, the VAT of each item and the
 * grand total. Nothing is guessed: a line without a price leaves the goods unsaid, an item without a rate leaves the tax to
 * the save. No shipping fee: the carton price includes delivery (owner 18/12/2026). The official figures are the BE's.
 */
export function QuoteTotalsPreview({
  form,
  quote,
  suggestedOf,
  orderTotalBefore = null,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote?: Quote;
  suggestedOf?: (index: number) => number | null;
  /** Supplement: what the order comes to without it. */
  orderTotalBefore?: number | null;
}) {
  const [lines, plateFees, removedOrderLineIds] = useWatch({
    control: form.control,
    name: ["lines", "plateFees", "removedOrderLineIds"],
  });
  const typed = typedMoney({ lines, plateFees, removedOrderLineIds }, quote, suggestedOf);
  const known = typed.lines.filter((item): item is PreviewItem => item !== null);
  const priced = typed.lines.length > 0 && known.length === typed.lines.length;
  const totals = previewTotals(known, typed.fees);
  const taxKnown = priced && [...known, ...typed.fees].every((item) => item.taxRate != null);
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
