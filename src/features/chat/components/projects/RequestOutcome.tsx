import { ADMIN_ROUTES, QUOTE_PERMISSIONS } from "@/constants";
import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { PermittedLink } from "@/components/backoffice/PermittedLink";

import { requestOutcomeSchema } from "../../project-schemas";

export function RequestOutcome({ value }: { value: unknown }) {
  const parsed = requestOutcomeSchema.safeParse(value);
  if (!parsed.success) return null;
  const { merge, outcome, quoteId, pricingRequestNumber } = parsed.data;
  const state =
    merge && merge.state in L.merges ? L.merges[merge.state as keyof typeof L.merges] : null;
  // QUOTED is also what the BE says of a request only confirmed for pricing, before any quote: where the answer itself is
  // shown beside this (the quote, or the pricing request), its number says what happened, and "Đã lập báo giá" may be wrong
  const named = outcome === "QUOTED" && !!(quoteId || pricingRequestNumber);
  const result =
    outcome && !named && outcome in L.outcomes
      ? L.outcomes[outcome as keyof typeof L.outcomes]
      : null;
  if (!state && !merge?.quoteId && !merge?.declineReason && !result) return null;
  return (
    <div className="text-ink-secondary space-y-1">
      {state && (
        <p>
          {state}
          {merge?.intoQuoteNumber || merge?.quoteNumber
            ? ` · ${merge.intoQuoteNumber ?? merge.quoteNumber}`
            : ""}
        </p>
      )}
      {merge?.quoteId && (
        <PermittedLink
          permission={QUOTE_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.quotes.detail(merge.quoteId)}
          className="text-accent-text hover:underline"
        >
          {F.openQuote(merge.quoteNumber)}
        </PermittedLink>
      )}
      {merge?.declineReason && <p>{merge.declineReason}</p>}
      {result && <p>{result}</p>}
    </div>
  );
}
