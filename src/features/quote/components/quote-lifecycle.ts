import { QUOTE_PRICE_REVIEW_LABELS, QUOTE_STATUS_LABELS as S } from "@/constants";

import type { Quote } from "@/features/quote/types";

/** The main way of a quote (QUOTE_TRANSITIONS), in the words of its statuses; a side exit becomes the last step. */
const MAIN = [S.DRAFT, S.SENT, S.ACCEPTED, S.CONVERTED];
/** While its prices wait for the Sales Manager the draft stands on a step of its own, in the header's words. */
const WAITING_PRICE = [S.DRAFT, QUOTE_PRICE_REVIEW_LABELS.badge, S.SENT, S.ACCEPTED, S.CONVERTED];

/** Where a quote stands on its way from draft to order. */
export function quoteLifecycle(quote: Quote): { steps: string[]; current: number } {
  switch (quote.status) {
    case "DRAFT":
      return quote.priceReviewPending
        ? { steps: WAITING_PRICE, current: 1 }
        : { steps: MAIN, current: 0 };
    case "SENT":
      return { steps: MAIN, current: 1 };
    case "CHANGES_REQUESTED":
      return { steps: [S.DRAFT, S.SENT, S.CHANGES_REQUESTED], current: 2 };
    case "ACCEPTED":
      return { steps: MAIN, current: 2 };
    case "CONVERTED":
      return { steps: MAIN, current: 3 };
    case "EXPIRED":
      return { steps: [S.DRAFT, S.SENT, S.EXPIRED], current: 2 };
    case "CANCELLED":
      return { steps: [S.DRAFT, S.CANCELLED], current: 1 };
  }
}
