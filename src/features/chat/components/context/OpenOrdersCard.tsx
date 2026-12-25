"use client";

import { ADMIN_ROUTES, CUSTOMER_PERMISSIONS, ORDER_PERMISSIONS } from "@/constants";
import { CHAT_CONTEXT_PANE_LABELS as L } from "@/constants/labels-chat-workspace";
import { formatMoney } from "@/lib/format/money";
import { PermittedLink } from "@/components/backoffice/PermittedLink";

import { openOrdersOf, orderStatusChip } from "../../selectors-workspace";
import { ChatStatusPill } from "../ChatStatusPill";
import { useDealThread } from "../deals/deal-thread";
import { ContextSection } from "./ContextSection";

import type { ChatConversation, CustomerDocument } from "../../schemas";

/**
 * D13 "Đơn hàng đang mở" (the mockup's `.oc`): one card per order — number mono, status pill, amount right-aligned
 * tabular; the order this conversation is about first, tagged. The number opens the order when the viewer may.
 * An order a deal of the conversation carries is shown there with its contract and payments ("Hồ sơ giao dịch"), so here
 * only the others are listed; all of them inside their deal → no block at all.
 */
export function OpenOrdersCard({
  conversation,
  orders,
}: {
  conversation: ChatConversation;
  orders: readonly CustomerDocument[];
}) {
  const thread = useDealThread();
  if (thread && !thread.ready) return null;
  const inDeals = new Set(thread?.deals.flatMap((deal) => (deal.order ? [deal.order.id] : [])));
  const rows = openOrdersOf(
    orders.filter((order) => !inDeals.has(order.id)),
    conversation,
  );
  if (rows.length === 0 && orders.length > 0) return null;
  return (
    <ContextSection
      title={rows.length < orders.length ? L.otherOpenOrders : L.openOrders}
      action={
        <PermittedLink
          permission={CUSTOMER_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.customers.tab(conversation.customerId, "orders")}
          className="text-accent-text text-xs hover:underline"
          fallback={null}
        >
          {L.viewAll}
        </PermittedLink>
      }
    >
      {rows.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{L.noOpenOrders}</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((order) => {
            const chip = orderStatusChip(order.status);
            return (
              <li
                key={order.id}
                className="border-border-default rounded-(--card-radius) border px-3.5 py-3"
              >
                <PermittedLink
                  permission={ORDER_PERMISSIONS.viewPage}
                  href={ADMIN_ROUTES.orders.detail(order.id)}
                  className="text-accent-text font-[family-name:var(--font-mono)] text-[0.8125rem] font-semibold hover:underline"
                  plainClassName="text-ink-primary font-[family-name:var(--font-mono)] text-[0.8125rem] font-semibold"
                >
                  {order.number ?? L.openOrders}
                </PermittedLink>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  {chip ? (
                    <ChatStatusPill toneKey={chip.toneKey} label={chip.label} className="min-w-0" />
                  ) : (
                    <span />
                  )}
                  {order.amount != null && (
                    <span className="text-ink-primary shrink-0 font-[family-name:var(--font-mono)] text-[0.9375rem] font-semibold tabular-nums">
                      {formatMoney(order.amount, order.currency ?? "VND")}
                    </span>
                  )}
                </div>
                {order.inThisConversation && (
                  <p className="text-ink-tertiary mt-1.5 text-xs">{L.inThisConversation}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </ContextSection>
  );
}
