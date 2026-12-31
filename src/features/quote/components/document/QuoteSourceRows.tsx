import {
  ADMIN_ROUTES,
  ORDER_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";
import { QUOTE_SUPPLEMENT_LABELS } from "@/constants/labels-quote-amendment";
import { QUOTE_DEAL_LABELS } from "@/constants/labels-quote-deal";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { QUOTE_PROJECT_LABELS } from "@/constants/labels-quote-project";

import { quoteProjectLabel } from "@/features/quote/project-selectors";
import { supplementSummary } from "@/features/quote/supplement-selectors";

import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { DocumentRow } from "@/components/shared/DocumentSheet";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";

import type { ComponentProps } from "react";
import type { Quote } from "@/features/quote/types";

const R = QUOTE_FORM_LABELS.request;

/** The number of a document the quote stands on: a link for whoever may open its page. */
function SourceLink(
  props: Pick<ComponentProps<typeof PermittedLink>, "permission" | "href" | "newTab" | "children">,
) {
  return (
    <PermittedLink
      {...props}
      className={`${FACT_CODE_CLASS} text-accent-text hover:underline`}
      plainClassName={FACT_CODE_CLASS}
    />
  );
}

/**
 * What the quote stands on: the costed pricing request (none on an old quote) and the customer's project; for a
 * supplementary quote also the quote it adds to and the order it changes (flow audit 2026-12-03 §6).
 */
export function QuoteSourceRows({
  quote,
  newTab = false,
}: {
  quote: Quote;
  /** On the form: the address, batches and dates are changed on the request, and the prices typed here must stay. */
  newTab?: boolean;
}) {
  const request = quote.pricingRequest;
  const supplement = supplementSummary(quote);
  return (
    <>
      {request && (
        <DocumentRow label={R.number}>
          <SourceLink
            permission={PRICING_REQUEST_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.pricingRequests.detail(request.id)}
            newTab={newTab}
          >
            {QUOTE_DEAL_LABELS.requestOf(request.requestNumber, request.revisionNo)}
          </SourceLink>
        </DocumentRow>
      )}
      {supplement?.baseQuoteId && supplement.baseQuoteNumber && (
        <DocumentRow label={QUOTE_SUPPLEMENT_LABELS.base}>
          <SourceLink
            permission={QUOTE_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.quotes.detail(supplement.baseQuoteId)}
            newTab={newTab}
          >
            {supplement.baseQuoteNumber}
          </SourceLink>
        </DocumentRow>
      )}
      {supplement?.amendsOrderId && supplement.amendsOrderNumber && (
        <DocumentRow label={QUOTE_SUPPLEMENT_LABELS.order}>
          <SourceLink
            permission={ORDER_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.orders.detail(supplement.amendsOrderId)}
            newTab={newTab}
          >
            {supplement.amendsOrderNumber}
          </SourceLink>
        </DocumentRow>
      )}
      <DocumentRow label={R.project}>{quoteProjectLabel(quote, QUOTE_PROJECT_LABELS)}</DocumentRow>
    </>
  );
}
