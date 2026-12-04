import { ADMIN_ROUTES, ORDER_CANCELLATION_REASON_LABELS } from "@/constants";
import { CHAT_CANCELLATION_CARD_LABELS as L } from "@/constants/labels-chat-actions";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { cancellationCardPayloadSchema } from "../../schemas";

import { CardFact, CardFallback, CardOrderLink, orderNumberLine } from "./CardLine";

import type { ChatCard } from "../../schemas";

const reasonLabel = (code: string | null) =>
  code ? (ORDER_CANCELLATION_REASON_LABELS as Readonly<Record<string, string>>)[code] : undefined;

/** D11.1: the customer's cancellation request, read-only — the order module decides (16 BR-03). */
export function CancellationRequestCardBody({
  card,
  text,
}: {
  card: ChatCard;
  text: string | null;
}) {
  const parsed = cancellationCardPayloadSchema.safeParse(card.payload);
  if (!parsed.success) return <CardFallback text={text} />;
  const p = parsed.data;
  const reason = reasonLabel(p.reasonCode);
  return (
    <div className="space-y-1.5">
      {orderNumberLine(p.orderNumber)}
      <p className="text-ink-secondary text-[0.8125rem]">
        {L.statuses[p.status]}
        {reason && ` · ${reason}`}
      </p>
      {p.requestedAt && (
        <p className="text-ink-tertiary text-xs">{L.requestedAt(formatDate(p.requestedAt))}</p>
      )}
      {p.decidedAt && (
        <p className="text-ink-tertiary text-xs">{L.decidedAt(formatDate(p.decidedAt))}</p>
      )}
      {p.retainedAmount != null && (
        <CardFact label={L.retained}>{formatMoney(p.retainedAmount, p.currency)}</CardFact>
      )}
      <CardOrderLink href={ADMIN_ROUTES.orders.cancellationRequest(p.orderId)} label={L.open} />
    </div>
  );
}
