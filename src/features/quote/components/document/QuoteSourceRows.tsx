import { ADMIN_ROUTES, PRICING_REQUEST_PERMISSIONS } from "@/constants";
import { QUOTE_DEAL_LABELS } from "@/constants/labels-quote-deal";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { QUOTE_PROJECT_LABELS } from "@/constants/labels-quote-project";

import { quoteProjectLabel } from "@/features/quote/project-selectors";

import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { DocumentRow } from "@/components/shared/DocumentSheet";

import type { Quote } from "@/features/quote/types";

const R = QUOTE_FORM_LABELS.request;

/** What the quote stands on: the costed pricing request (none on an old quote) and the customer's project. */
export function QuoteSourceRows({
  quote,
  newTab = false,
}: {
  quote: Quote;
  /** On the form: the address, batches and dates are changed on the request, and the prices typed here must stay. */
  newTab?: boolean;
}) {
  const request = quote.pricingRequest;
  return (
    <>
      {request && (
        <DocumentRow label={R.number}>
          <PermittedLink
            permission={PRICING_REQUEST_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.pricingRequests.detail(request.id)}
            className="text-accent-text font-mono hover:underline"
            plainClassName="font-mono"
            newTab={newTab}
          >
            {QUOTE_DEAL_LABELS.requestOf(request.requestNumber, request.revisionNo)}
          </PermittedLink>
        </DocumentRow>
      )}
      <DocumentRow label={R.project}>{quoteProjectLabel(quote, QUOTE_PROJECT_LABELS)}</DocumentRow>
    </>
  );
}
