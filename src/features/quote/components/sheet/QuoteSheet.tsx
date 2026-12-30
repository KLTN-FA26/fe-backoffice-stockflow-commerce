import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";

import { customerCodeLabel } from "@/lib/domain/customer-code";
import { formatDate } from "@/lib/format/date";

import { isExpired } from "@/features/quote/selectors";

import { CustomerName } from "@/components/backoffice/CustomerName";
import {
  DocumentColumn,
  DocumentFoot,
  DocumentHead,
  DocumentRow,
  DocumentSheet,
} from "@/components/shared/DocumentSheet";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";

import { SupplementNote } from "../amendment/SupplementNote";
import { QuoteBatchAmounts } from "../detail/QuoteBatchAmounts";
import { QuoteDeliveryColumn } from "../document/QuoteDeliveryColumn";
import { QuoteSourceRows } from "../document/QuoteSourceRows";
import { QuoteTermsText } from "../document/QuoteTermsText";
import { QuoteItemsTable } from "./QuoteItemsTable";
import { QuoteTotals } from "./QuoteTotals";
import { RequotedFromRow } from "./RequotedFromRow";

import type { Quote } from "@/features/quote/types";

/** #286: the customer's name and code come with the quote, so the page reads no customer. */
function CustomerColumn({ quote }: { quote: Quote }) {
  return (
    <DocumentColumn label={D.customer.title}>
      <DocumentRow label={D.customer.title} strong>
        <CustomerName id={quote.customerId} name={quote.customerName} />
      </DocumentRow>
      {quote.customerCode && (
        <DocumentRow label={customerCodeLabel(quote.customerCode)}>
          <span className={FACT_CODE_CLASS}>{quote.customerCode}</span>
        </DocumentRow>
      )}
    </DocumentColumn>
  );
}

function QuoteColumn({ quote }: { quote: Quote }) {
  const expired = quote.status === "SENT" && isExpired(quote.validUntil);
  return (
    <DocumentColumn label={D.quote.title}>
      <DocumentRow label={D.quote.createdAt}>{formatDate(quote.createdAt)}</DocumentRow>
      <DocumentRow label={D.quote.validUntil}>
        <span className={expired ? "text-danger" : undefined}>
          {formatDate(quote.validUntil)}
          {expired && ` · ${D.quote.expired}`}
        </span>
      </DocumentRow>
      <QuoteSourceRows quote={quote} />
      {quote.requotedFrom && <RequotedFromRow from={quote.requotedFrom} />}
    </DocumentColumn>
  );
}

/**
 * The quote as one business paper, read only, in the order of the form and of the PDF the customer gets (owner
 * 30/12/2026): whom it is for, where the goods go, the quote itself; the goods with their fees; the grand total last. A
 * fact the quote does not have is left out, never a dash. No expected warehouse and no shipping fee (owner 18/12/2026).
 */
export function QuoteSheet({ quote }: { quote: Quote }) {
  return (
    <DocumentSheet label={D.sheet}>
      <DocumentHead label={D.profile}>
        <CustomerColumn quote={quote} />
        <QuoteDeliveryColumn quote={quote} />
        <QuoteColumn quote={quote} />
      </DocumentHead>
      <QuoteItemsTable quote={quote} />
      <DocumentFoot
        aside={
          <>
            <QuoteBatchAmounts quote={quote} />
            <SupplementNote quote={quote} />
            {quote.terms && <QuoteTermsText terms={quote.terms} />}
          </>
        }
      >
        <QuoteTotals quote={quote} />
      </DocumentFoot>
    </DocumentSheet>
  );
}
