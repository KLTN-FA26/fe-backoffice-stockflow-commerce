import { QUOTE_PRICE_REVIEW_LABELS, QUOTE_STATUS_LABELS } from "@/constants";

import { QUOTE_LIST_LABELS, QUOTE_STATUS_TONE_KEY } from "./copy";

import type { Quote } from "@/features/quote/types";

/**
 * Name and status at the top of a quote's pages, the reading one and the editing one alike. A draft whose prices wait for
 * approval reads "Chờ duyệt giá" there and nowhere else (it is still DRAFT to the BE).
 */
export function quoteHeading(quote: Quote): {
  name: string;
  status: { tone: string; label: string };
} {
  const waitingPrice = quote.status === "DRAFT" && quote.priceReviewPending;
  return {
    name:
      quote.revision > 1
        ? `${quote.quoteNumber} · ${QUOTE_LIST_LABELS.revision(quote.revision)}`
        : quote.quoteNumber,
    status: waitingPrice
      ? { tone: QUOTE_STATUS_TONE_KEY.CHANGES_REQUESTED, label: QUOTE_PRICE_REVIEW_LABELS.badge }
      : { tone: QUOTE_STATUS_TONE_KEY[quote.status], label: QUOTE_STATUS_LABELS[quote.status] },
  };
}
