/**
 * The price review's three decisions (14 BR-10, B2.3) — mutations + invalidation map (api-conventions §2.3).
 * - Success → the quote (detail, list, status counts, margins: all under `quoteKeys.all`), the work queues (the work
 *   home's counts `dashboard-count`, the assistant's work queue and its price review slot under `assistant`) and the
 *   quote request boxes (their progress has a PRICE_REVIEW step).
 * - A stale answer (OPTIMISTIC_LOCK, decided meanwhile by someone else — QUOTE_PRICE_REVIEW_NOT_PENDING —, a cost lapsed
 *   since — QUOTE_PRICING_NOT_READY —, a price now below cost — QUOTE_BELOW_COST_REASON_REQUIRED) reloads the quote and
 *   its margins; nothing is resent.
 */

import { ASSISTANT_QUERY_ROOT } from "@/constants/assistant";
import { DASHBOARD_QUERY_KEYS } from "@/constants/dashboard";
import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants/labels-quote-price-review";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { QUOTE_STALE_CODES } from "./errors";
import { approveQuotePrice, rejectQuotePrice, withdrawQuotePriceReview } from "./price-review-api";
import { quoteKeys } from "./queries";

import type { Quote } from "./types";

const T = QUOTE_PRICE_REVIEW_LABELS.toast;

/** BE refuses an approval on figures that moved since the screen read them (D1: measured again at approval). */
export const PRICE_REVIEW_STALE_CODES = [
  ...QUOTE_STALE_CODES,
  "QUOTE_PRICING_NOT_READY",
  "QUOTE_BELOW_COST_REASON_REQUIRED",
] as const;

export const PRICE_REVIEW_INVALIDATIONS = [
  quoteKeys.all,
  [DASHBOARD_QUERY_KEYS.count],
  [ASSISTANT_QUERY_ROOT],
  QUERY_ROOTS.projectQuoteRequests,
] as const;

function decision<TInput>(fn: (input: TInput) => Promise<Quote>, successMessage: string) {
  return withStaleRefetch(
    createMutation<TInput, Quote>(fn, {
      invalidate: PRICE_REVIEW_INVALIDATIONS,
      successMessage,
      showErrorToast: false,
    }),
    [quoteKeys.all],
    PRICE_REVIEW_STALE_CODES,
  );
}

export const useApproveQuotePrice = decision(approveQuotePrice, T.approved);
export const useRejectQuotePrice = decision(rejectQuotePrice, T.rejected);
export const useWithdrawQuotePriceReview = decision(withdrawQuotePriceReview, T.withdrawn);
