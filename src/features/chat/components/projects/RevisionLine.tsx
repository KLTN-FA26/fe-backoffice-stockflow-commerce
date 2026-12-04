import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";
import { QUOTE_REVISION_CAUSE } from "@/constants/statuses";

/**
 * A quote being revised: who reopened it — "Sale thu hồi để sửa" (with the reason the customer reads) or the customer.
 * Shared by the project dossier and the chat's quote card (BE `DocumentCards.quoteChanged` marks the card of the
 * revision Sales took back with `revising`, `revisionCause`, `revisionNote`).
 */
export function RevisionLine({
  quote,
}: {
  quote: { revising: boolean; revisionCause?: string | null; revisionNote?: string | null };
}) {
  if (!quote.revising || !quote.revisionCause) return null;
  if (quote.revisionCause === QUOTE_REVISION_CAUSE.SALES_WITHDRAWN)
    return (
      <p>
        {L.salesWithdrawn}
        {quote.revisionNote ? ` · ${L.withdrawnNote(quote.revisionNote)}` : ""}
      </p>
    );
  return quote.revisionCause === QUOTE_REVISION_CAUSE.CUSTOMER_CHANGES ? (
    <p>{L.customerChanges}</p>
  ) : null;
}
