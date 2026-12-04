import { ADMIN_ROUTES, SHIPMENT_PERMISSIONS } from "@/constants";
import { CHAT_DELIVERY_FAILURE_CARD_LABELS as L } from "@/constants/labels-chat-actions";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { PermittedLink } from "@/components/backoffice/PermittedLink";

import { deliveryFailureCardPayloadSchema } from "../../schemas";
import { CardFact, CardFallback, CardOrderLink, orderNumberLine } from "./CardLine";

import type { ChatCard } from "../../schemas";

const LINK = "text-accent-text block text-[0.8125rem] hover:underline";

/** D11.3: a shipment that came back and what Sales decided — no internal note, no carton list. */
export function DeliveryFailureCardBody({ card, text }: { card: ChatCard; text: string | null }) {
  const parsed = deliveryFailureCardPayloadSchema.safeParse(card.payload);
  if (!parsed.success) return <CardFallback text={text} />;
  const p = parsed.data;
  const mode =
    p.redeliveryMode === "WITH_BATCH" && p.travelsWithBatchSeq != null
      ? L.withBatch(p.travelsWithBatchSeq)
      : p.redeliveryMode
        ? L.modes[p.redeliveryMode]
        : null;
  return (
    <div className="space-y-1.5">
      {orderNumberLine(p.orderNumber)}
      {p.awaitingReceipt && <p className="text-ink-secondary text-xs">{F.awaitingReceipt}</p>}
      {p.dueAt && <p className="text-ink-secondary text-xs">{F.dueAt(formatDateTime(p.dueAt))}</p>}
      <p className="text-ink-secondary text-[0.8125rem]">
        {L.statuses[p.status]}
        {mode && ` · ${mode}`}
      </p>
      {p.shipmentCode && <p className="text-ink-tertiary text-xs">{L.shipment(p.shipmentCode)}</p>}
      {p.redeliveredShipmentCode && (
        <p className="text-ink-tertiary text-xs">{L.redelivered(p.redeliveredShipmentCode)}</p>
      )}
      {/* BE: the codes stay null; the shipment pages open by id, for whoever may open them */}
      {p.shipmentId && (
        <PermittedLink
          permission={SHIPMENT_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.shipments.detail(p.shipmentId)}
          className={LINK}
          fallback={null}
        >
          {L.openShipment}
        </PermittedLink>
      )}
      {p.redeliveredShipmentId && (
        <PermittedLink
          permission={SHIPMENT_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.shipments.detail(p.redeliveredShipmentId)}
          className={LINK}
          fallback={null}
        >
          {L.openRedelivered}
        </PermittedLink>
      )}
      {p.feeGross != null && p.feeGross > 0 && (
        <CardFact label={L.fee}>{formatMoney(p.feeGross, p.currency)}</CardFact>
      )}
      <CardOrderLink href={ADMIN_ROUTES.orders.deliveryFailureCases(p.orderId)} label={L.open} />
    </div>
  );
}
