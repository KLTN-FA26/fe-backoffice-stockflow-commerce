import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { findWf02Order } from "./mock-contract-orders";
import { pendingMergeAskCount } from "./mock-quote-amendment-store";
import { refuse } from "./mock-quote-refusal";

/** BE OrderMergeAsks.requireNoneWaiting: send, credit approval and paper signature. */
export function requireNoMockMergeAsk(orderId: string): void {
  const order = findWf02Order(orderId);
  const count = pendingMergeAskCount(order?.sourceQuoteId ?? "");
  if (count > 0)
    refuse(409, "CONTRACT_MERGE_ASK_PENDING", F.mergePending(order?.sourceQuoteNumber), [], {
      count,
      quoteNumber: order?.sourceQuoteNumber ?? null,
    });
}
