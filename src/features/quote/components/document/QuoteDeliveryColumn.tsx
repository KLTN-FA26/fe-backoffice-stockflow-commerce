import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { formatDate } from "@/lib/format/date";

import { deliveryAddressParts } from "@/features/quote/delivery-selectors";

import { DocumentColumn, DocumentRow } from "@/components/shared/DocumentSheet";
import { PersonWithPhone } from "@/components/shared/PersonWithPhone";

import type { Quote } from "@/features/quote/types";

const R = QUOTE_FORM_LABELS.request;

/**
 * Who receives the goods, where, by when and in how many batches: the pricing request's, read only on both pages of a
 * quote (HOP-DONG-API 2026-12-18 §6.2). The address is the snapshot the customer accepts; an old quote has the province
 * only. A fact the quote does not have is left out, never a dash.
 */
export function QuoteDeliveryColumn({ quote }: { quote: Quote }) {
  const address = quote.deliveryAddress ? deliveryAddressParts(quote.deliveryAddress) : null;
  const place = address?.place ?? quote.deliveryProvinceName ?? null;
  if (!place && !quote.requestedDeliveryDate && quote.plannedDeliveryBatches == null) return null;
  return (
    <DocumentColumn label={D.delivery.title}>
      {address?.recipient && (
        <DocumentRow label={D.delivery.recipient}>
          <PersonWithPhone {...address.recipient} />
        </DocumentRow>
      )}
      {place && (
        <DocumentRow label={R.address}>
          {place}
          {address && quote.deliveryAddressId == null && (
            <span className="text-ink-tertiary font-normal"> ({R.removedFromBook})</span>
          )}
        </DocumentRow>
      )}
      {quote.requestedDeliveryDate && (
        <DocumentRow label={QUOTE_FORM_LABELS.deliverBy}>
          {formatDate(quote.requestedDeliveryDate)}
        </DocumentRow>
      )}
      {quote.plannedDeliveryBatches != null && (
        <DocumentRow
          label={R.batches}
        >{`${quote.plannedDeliveryBatches} ${R.batchesUnit}`}</DocumentRow>
      )}
    </DocumentColumn>
  );
}
