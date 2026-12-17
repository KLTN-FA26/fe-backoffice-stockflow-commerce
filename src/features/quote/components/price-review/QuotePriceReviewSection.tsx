"use client";

import { Scale } from "lucide-react";

import { QUOTE_PRICE_APPROVAL_PERMISSIONS, QUOTE_PRICE_REVIEW_LABELS } from "@/constants";
import { useCan } from "@/lib/auth/components/Can";
import { DetailSection } from "@/components/shared/DetailSection";
import { Notice } from "@/components/shared/Notice";

import { PriceCheckTable } from "./PriceCheckTable";
import { PriceReviewFacts } from "./PriceReviewFacts";
import { PriceReviewMarginsBlock } from "./PriceReviewMarginsBlock";
import { priceReviewView } from "./price-review-view";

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
export function QuotePriceReviewSection({ quote }: { quote: Quote }) {
  const canReadMargins = useCan(QUOTE_PRICE_APPROVAL_PERMISSIONS.approve);
  const view = priceReviewView(quote);
  if (!view) return null;
  const flagged = view.lines.filter((line) => line.needsApproval).length;
  const title = view.approved
    ? L.section.approvedTitle
    : view.mode === "review"
      ? L.section.reviewTitle
      : L.section.checkTitle;
  return (
    <DetailSection title={title} icon={Scale}>
      <div className="space-y-3">
        {view.review && <PriceReviewFacts review={view.review} />}
        {view.willNeedApproval && <Notice tone="warning">{L.notice.willNeedApproval}</Notice>}
        {view.approved ? (
          <p className="text-positive-ink text-sm font-medium">{L.outcome.APPROVED}</p>
        ) : (
          flagged > 0 && (
            <p className="text-warning-ink text-sm font-medium">
              {L.section.someNeedApproval(flagged, view.lines.length)}{" "}
              <span className="text-ink-secondary text-xs font-normal">
                · {L.section.belowFloor}
              </span>
            </p>
          )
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
      </div>
    </DetailSection>
  );
}
