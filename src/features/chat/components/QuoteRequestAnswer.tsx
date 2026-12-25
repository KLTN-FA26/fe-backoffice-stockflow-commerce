"use client";

import { ADMIN_ROUTES, PRICING_REQUEST_PERMISSIONS, QUOTE_PERMISSIONS } from "@/constants";
import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";

import { PermittedLink } from "@/components/backoffice/PermittedLink";

import type { QuoteRequestView } from "../selectors";

const LINK = "text-accent-text hover:underline";
const PLAIN = "text-ink-secondary block";

/**
 * What became of the customer's request: its quote once there is one, until then the pricing request Sales confirmed it
 * into. Each number opens its page for whoever may (AUTH-8), and stays as text for everybody else.
 */
export function QuoteRequestAnswer({ view }: { view: QuoteRequestView }) {
  if (view.quoteId)
    return (
      <PermittedLink
        permission={QUOTE_PERMISSIONS.viewPage}
        href={ADMIN_ROUTES.quotes.detail(view.quoteId)}
        className={LINK}
        plainClassName={PLAIN}
      >
        {L.requestCard.quote(view.quoteNumber)}
      </PermittedLink>
    );
  if (!view.pricingRequestNumber) return null;
  const label = L.requestCard.pricingRequest(view.pricingRequestNumber);
  if (!view.pricingRequestId) return <span className={PLAIN}>{label}</span>;
  return (
    <PermittedLink
      permission={PRICING_REQUEST_PERMISSIONS.viewPage}
      href={ADMIN_ROUTES.pricingRequests.detail(view.pricingRequestId)}
      className={LINK}
      plainClassName={PLAIN}
    >
      {label}
    </PermittedLink>
  );
}
