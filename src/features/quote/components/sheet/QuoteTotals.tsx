import { QUOTE_SUPPLEMENT_LABELS } from "@/constants/labels-quote-amendment";
import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { formatMoney } from "@/lib/format/money";

import { displayTotals } from "@/features/quote/selectors";

import {
  DocumentTotal,
  DocumentTotalNote,
  DocumentTotals,
} from "@/components/shared/DocumentSheet";

import type { Quote } from "@/features/quote/types";

const T = QUOTE_FORM_LABELS.totals;
const money = (value: number) => formatMoney(value, "VND");

/** What the quote comes to, the last thing on the sheet: the BE's figures, the accepted ones once the customer did. */
export function QuoteTotals({ quote }: { quote: Quote }) {
  const totals = displayTotals(quote);
  const orderTotalBefore = quote.supplement?.orderTotalBefore;
  const before = orderTotalBefore != null && (
    <DocumentTotalNote>
      {QUOTE_SUPPLEMENT_LABELS.totalBefore(money(orderTotalBefore))}
    </DocumentTotalNote>
  );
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
              <>
                {quote.accepted && <DocumentTotalNote>{D.totals.accepted}</DocumentTotalNote>}
                {before}
              </>
            }
          >
            {money(totals.total)}
          </DocumentTotal>
        </>
      ) : (
        <DocumentTotal label={T.total} strong muted notes={before}>
          {D.totals.notPriced}
        </DocumentTotal>
      )}
    </DocumentTotals>
  );
}
