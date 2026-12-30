import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { formatMoney } from "@/lib/format/money";

import { displayTotals } from "@/features/quote/selectors";

import { DocumentTotal, DocumentTotals } from "@/components/shared/DocumentSheet";

import type { Quote } from "@/features/quote/types";

const T = QUOTE_FORM_LABELS.totals;
const money = (value: number) => formatMoney(value, "VND");

/** What the quote comes to, the last thing on the sheet: the BE's figures, the accepted ones once the customer did. */
export function QuoteTotals({ quote }: { quote: Quote }) {
  const totals = displayTotals(quote);
  return (
    <DocumentTotals label={D.totals.title}>
      {totals ? (
        <>
          <DocumentTotal label={T.subtotal}>{money(totals.subtotal)}</DocumentTotal>
          <DocumentTotal label={T.fees}>{money(totals.fees)}</DocumentTotal>
          <DocumentTotal label={T.tax}>{money(totals.tax)}</DocumentTotal>
          <DocumentTotal
            label={T.total}
            strong
            notes={
              quote.accepted && (
                <span className="text-ink-secondary block text-xs leading-4 font-normal">
                  {D.totals.accepted}
                </span>
              )
            }
          >
            {money(totals.total)}
          </DocumentTotal>
        </>
      ) : (
        <DocumentTotal label={T.total} strong muted>
          {D.totals.notPriced}
        </DocumentTotal>
      )}
    </DocumentTotals>
  );
}
