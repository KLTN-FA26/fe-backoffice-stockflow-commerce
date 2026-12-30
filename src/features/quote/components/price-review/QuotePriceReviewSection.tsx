"use client";

import { QUOTE_PRICE_APPROVAL_PERMISSIONS, QUOTE_PRICE_REVIEW_LABELS } from "@/constants";
import { useCan } from "@/lib/auth/components/Can";
import { displayTotals } from "@/features/quote/selectors";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { Notice } from "@/components/shared/Notice";

import { PriceCheckTable } from "./PriceCheckTable";
import { PriceReviewFacts } from "./PriceReviewFacts";
import { PriceReviewMarginsBlock } from "./PriceReviewMarginsBlock";
import { priceReviewView, reviewOnStrip } from "./price-review-view";
import { useDecidesPrice } from "./usePriceDecision";

import type { QuoteCustomerHistorySlot } from "@/features/quote/assistant-slot";
import type { Quote } from "@/features/quote/types";

const L = QUOTE_PRICE_REVIEW_LABELS;

/**
 * The prices of a quote against their bands (14 BR-10, B2.3), when there is something to decide or that was decided
 * (`priceReviewView`): a waiting or approved review of this revision — who sent it, when, its deadline — or a draft's
 * live check with a line below the floor.
 *
 * A reader holding `sales-quote-price-approvals:APPROVE` reads the review with each break's cost, margin, zone and band
 * layer (`PriceReviewMarginsBlock`); anyone else reads floor and suggestion only (`PriceCheckTable`) — no cost column at
 * all, never an empty one (BR-Q10: Sales never read a cost). UI-only, Backend phải re-check (the margins answer 403).
 */
export function QuotePriceReviewSection({
  quote,
  customerHistorySlot,
}: {
  quote: Quote;
  /** The customer history card beside the review (survey C6, flow step 7), filled by the composing page. */
  customerHistorySlot?: QuoteCustomerHistorySlot;
}) {
  const canReadMargins = useCan(QUOTE_PRICE_APPROVAL_PERMISSIONS.approve);
  const decides = useDecidesPrice(quote);
  const view = priceReviewView(quote);
  if (!view) return null;
  const flagged = view.lines.filter((line) => line.needsApproval).length;
  const verdict = view.approved ? (
    <p className="text-positive-ink text-sm font-medium">{L.outcome.APPROVED}</p>
  ) : (
    flagged > 0 && (
      <p className="text-warning-ink text-sm font-medium">
        {L.section.someNeedApproval(flagged, view.lines.length)}{" "}
        <span className="text-ink-secondary text-xs font-normal">· {L.section.belowFloor}</span>
      </p>
    )
  );
  const title = view.approved
    ? L.section.approvedTitle
    : view.mode === "review"
      ? L.section.reviewTitle
      : L.section.checkTitle;
  const section = (
    <DetailPanel title={title} flush>
      {(view.review || view.willNeedApproval || verdict) && (
        <div className="space-y-3 p-4">
          {view.review && (
            <PriceReviewFacts
              review={view.review}
              total={decides ? displayTotals(quote)?.total : null}
            />
          )}
          {view.review?.note && !reviewOnStrip(quote) && (
            <p className="text-sm">
              <strong>{L.notice.note}</strong>{" "}
              <span className="whitespace-pre-line">{view.review.note}</span>
            </p>
          )}
          {view.willNeedApproval && <Notice tone="warning">{L.notice.willNeedApproval}</Notice>}
          {verdict}
        </div>
      )}
      {view.mode === "review" && canReadMargins ? (
        <PriceReviewMarginsBlock
          quoteId={quote.id}
          fallbackLines={view.lines}
          approved={view.approved}
        />
      ) : (
        <PriceCheckTable lines={view.lines} approved={view.approved} />
      )}
    </DetailPanel>
  );
  // Only where there is a price to decide: the card follows the review, with the quote's customer and SKUs.
  if (!customerHistorySlot) return section;
  return (
    <>
      {section}
      {customerHistorySlot({
        customerId: quote.customerId,
        skus: quote.lines.map((line) => line.sku),
      })}
    </>
  );
}
