/** New inbox categories derived from existing mock quotes and sample rounds; no fabricated business records. */
import { ORDER_PERMISSIONS, PRODUCTION_ORDER_PERMISSIONS, QUOTE_PERMISSIONS } from "@/constants";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";
import { ADMIN_ROUTES } from "@/constants/routes";

import { mockContracts } from "./mock-contract-store";
import { roundsOf, sampleOrders } from "./mock-production-sample-store";
import { latestOf, queueStateOf, roundResult } from "./mock-production-sample-view";
import { pendingMockMergeAsks } from "./mock-quote-amendment-store";
import { findMockQuote } from "./mock-quote-store";
import { liveSupplementOfOrder } from "./mock-quote-supplement";

import type { MockFlowNotice } from "./mock-order-flow-notices";
import type { Notification } from "@/features/notification/types";
import type { PermissionCode } from "@/lib/auth";

type NoticeFactory = (
  recipientId: string,
  key: string,
  permission: PermissionCode,
  fields: Pick<Notification, "category" | "severity" | "title" | "body" | "link" | "sourceId">,
) => MockFlowNotice;

export function finalRoundNotices(recipient: string, notice: NoticeFactory): MockFlowNotice[] {
  const out: MockFlowNotice[] = [];
  for (const ask of pendingMockMergeAsks()) {
    const quote = findMockQuote(ask.quoteId);
    if (quote)
      out.push(
        notice(recipient, `quote-merge-ask:${ask.requestId}`, QUOTE_PERMISSIONS.update, {
          category: "QUOTE_MERGE_ASK",
          severity: "INFO",
          title: F.mergePending(quote.quoteNumber),
          body: null,
          link: ADMIN_ROUTES.quotes.detail(quote.id),
          sourceId: quote.id,
        }),
      );
  }
  for (const contract of mockContracts()) {
    const supplement = liveSupplementOfOrder(contract.orderId);
    if (contract.status === "SENT" && supplement && !supplement.sentAt)
      out.push(
        notice(recipient, `supplement-blocks-signing:${supplement.id}`, ORDER_PERMISSIONS.read, {
          category: "SALES_FOLLOW_UP",
          severity: "WARN",
          title: F.supplementPreparing,
          body: supplement.quoteNumber,
          link: ADMIN_ROUTES.quotes.detail(supplement.id),
          sourceId: supplement.id,
        }),
      );
  }
  for (const order of sampleOrders()) {
    const round = latestOf(roundsOf(order.id));
    if (!round) continue;
    if (queueStateOf(order) === "AWAITING_CUSTOMER")
      out.push(
        notice(recipient, `sample-round-unanswered:${round.id}`, ORDER_PERMISSIONS.read, {
          category: "SALES_FOLLOW_UP",
          severity: "INFO",
          title: F.sampleUnanswered(order.code),
          body: null,
          link: ADMIN_ROUTES.orders.detail(order.salesOrderId),
          sourceId: order.salesOrderId,
        }),
      );
    if (roundResult(round))
      out.push(
        notice(recipient, `sample-answered:${round.id}`, PRODUCTION_ORDER_PERMISSIONS.read, {
          category: "PRINT_SAMPLE",
          severity: "INFO",
          title: F.sampleAnswered(order.code),
          body: null,
          link: ADMIN_ROUTES.productionOrders.detail(order.id),
          sourceId: order.id,
        }),
      );
  }
  return out;
}
