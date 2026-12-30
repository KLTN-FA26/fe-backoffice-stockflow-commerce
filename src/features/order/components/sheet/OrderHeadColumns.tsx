import { ADMIN_ROUTES, ORDER_NEXT_STEP_STRIP_LABELS, QUOTE_PERMISSIONS } from "@/constants";
import { ORDER_DOCUMENT_LABELS as D } from "@/constants/labels-order-document";

import { customerCodeLabel } from "@/lib/domain/customer-code";
import { formatDateTime } from "@/lib/format";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { DocumentColumn, DocumentRow } from "@/components/shared/DocumentSheet";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";

import { SectionLink } from "../SectionLink";

import type { Order } from "../../types";

/** Who ordered (#286: name and code come with the order). Without a customer account it is named after who receives it. */
export function OrderCustomerColumn({ order }: { order: Order }) {
  const { customerId, customerName, customerCode, recipientName } = order;
  return (
    <DocumentColumn label={D.customer.title}>
      {(customerId || recipientName) && (
        <DocumentRow label={D.customer.title} strong>
          {customerId ? (
            <CustomerName id={customerId} name={customerName} code={customerCode} />
          ) : (
            recipientName
          )}
        </DocumentRow>
      )}
      {customerCode && customerName && (
        <DocumentRow label={customerCodeLabel(customerCode)}>
          <span className={FACT_CODE_CLASS}>{customerCode}</span>
        </DocumentRow>
      )}
    </DocumentColumn>
  );
}

/** The papers around the order: when it was placed, the quote it came from (BO-UX-25, R5-7), its contract. */
export function OrderPapersColumn({
  order,
  contractNumber,
}: {
  order: Order;
  contractNumber: string | null;
}) {
  const { placedAt, sourceQuoteId, sourceQuoteNumber } = order;
  return (
    <DocumentColumn label={D.papers.title}>
      <DocumentRow label={D.papers.placedAt}>{formatDateTime(placedAt)}</DocumentRow>
      {sourceQuoteId && (
        <DocumentRow label={D.papers.quote}>
          <PermittedLink
            permission={QUOTE_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.quotes.detail(sourceQuoteId)}
            className="text-accent-text hover:underline"
          >
            {sourceQuoteNumber ? (
              <span className={FACT_CODE_CLASS}>{sourceQuoteNumber}</span>
            ) : (
              D.papers.openQuote
            )}
          </PermittedLink>
        </DocumentRow>
      )}
      {contractNumber && (
        <DocumentRow label={D.papers.contract}>
          <SectionLink href={ORDER_NEXT_STEP_STRIP_LABELS.contract.anchor}>
            <span className={FACT_CODE_CLASS}>{contractNumber}</span>
          </SectionLink>
        </DocumentRow>
      )}
    </DocumentColumn>
  );
}
