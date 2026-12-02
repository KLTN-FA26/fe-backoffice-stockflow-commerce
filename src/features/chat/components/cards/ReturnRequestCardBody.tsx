import { ADMIN_ROUTES } from "@/constants";
import { CHAT_RETURN_CARD_LABELS as L } from "@/constants/labels-chat-actions";
import { RETURN_STATUS_BY_API } from "@/constants/returns";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { statusLabelVi } from "@/lib/status-map";

import { returnCardPayloadSchema } from "../../schemas";

import { CardFact, CardFallback, CardOrderLink, orderNumberLine } from "./CardLine";

import type { ChatCard } from "../../schemas";

/** D11.2: the return request (RMA), its lines and refund, read-only; status words of the `rma` domain. */
export function ReturnRequestCardBody({ card, text }: { card: ChatCard; text: string | null }) {
  const parsed = returnCardPayloadSchema.safeParse(card.payload);
  if (!parsed.success) return <CardFallback text={text} />;
  const p = parsed.data;
  const fe = (RETURN_STATUS_BY_API as Readonly<Record<string, string>>)[p.status];
  const status = fe ? statusLabelVi(fe, "rma") : null;
  return (
    <div className="space-y-1.5">
      {orderNumberLine(p.rmaNumber ? `${p.rmaNumber} · ${p.orderNumber}` : p.orderNumber)}
      {status && <p className="text-ink-secondary text-[0.8125rem]">{status}</p>}
      {p.returnDeadline && (
        <p className="text-ink-tertiary text-xs">{L.deadline(formatDate(p.returnDeadline))}</p>
      )}
      {p.lines.length > 0 && (
        <ul className="border-border-default space-y-0.5 border-t pt-1.5 text-[0.8125rem]">
          {p.lines.map((line) => (
            <li key={line.sku} className="flex justify-between gap-3">
              <span className="text-ink-primary min-w-0 truncate">
                {line.productName ?? line.sku}
              </span>
              <span className="text-ink-secondary shrink-0 tabular-nums">
                {L.line(line.requestedQuantity, line.approvedQuantity)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {p.refundedAmount != null && (
        <CardFact label={L.refunded}>{formatMoney(p.refundedAmount, p.currency)}</CardFact>
      )}
      <CardOrderLink href={ADMIN_ROUTES.orders.detail(p.orderId)} label={L.open} />
    </div>
  );
}
