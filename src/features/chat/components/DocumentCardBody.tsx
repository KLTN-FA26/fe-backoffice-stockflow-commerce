"use client";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";
import { CHAT_INBOX_LABELS } from "@/constants/labels-chat";

import { formatMoney } from "@/lib/format/money";

import { PermittedLink } from "@/components/backoffice/PermittedLink";

import { isTransferCard, transferViewFromCard } from "../card-view";
import { chatStatusWord } from "../inbox-view";
import { payloadNumber, payloadText } from "../selectors";
import { ContractBody, QuoteBody } from "./FinancialCardBody";
import { TransferDetails } from "./TransferDetails";

import type { ChatCard } from "../schemas";

const LINK = "text-accent-text hover:underline";

/**
 * Báo giá: số, tổng, trạng thái của báo giá, hiệu lực đến (BO-UX-48); đã lên đơn thì có link tới đơn. Link chỉ hiện khi
 * mở được trang đích (VIEW_PAGE, AUTH-8); số chứng từ đã in trên thẻ nên thiếu quyền thì bỏ chữ "Mở …".
 */
/**
 * Thẻ khác (hoá đơn, trạng thái đơn, duyệt mẫu…): số chứng từ, số tiền, link tới đơn. Thẻ trạng thái đơn ghi trạng thái
 * lô giao bằng chữ (bo-32: không lộ `DELIVERED`).
 */
function OtherBody({ card }: { card: ChatCard }) {
  const number =
    payloadText(card, "number") ?? payloadText(card, "code") ?? payloadText(card, "orderNumber");
  const rawStatus = card.kind === "ORDER_STATUS" ? payloadText(card, "status") : null;
  const shipmentStatus = rawStatus ? (chatStatusWord(rawStatus) ?? rawStatus) : null;
  const amount = payloadNumber(card, "grandTotal") ?? payloadNumber(card, "amount");
  const orderId = payloadText(card, "orderId") ?? payloadText(card, "salesOrderId");
  return (
    <div className="space-y-1">
      {number && <div className="font-[family-name:var(--font-mono)]">{number}</div>}
      {shipmentStatus && (
        <div className="text-ink-secondary">
          {CHAT_INBOX_LABELS.shipment}: {shipmentStatus}
        </div>
      )}
      {amount != null && (
        <div className="tabular-nums">
          {formatMoney(amount, payloadText(card, "currency") ?? "VND")}
        </div>
      )}
      {orderId && (
        <PermittedLink
          permission={ORDER_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.orders.detail(orderId)}
          className={LINK}
          fallback={null}
        >
          {L.card.openOrder("")}
        </PermittedLink>
      )}
    </div>
  );
}

/** Thân thẻ chứng từ theo `card.kind`; thẻ chuyển khoản hiện đủ trường khách nhận (BO-UX-45). */
export function DocumentCardBody({ card }: { card: ChatCard }) {
  if (card.kind === "QUOTE") return <QuoteBody card={card} />;
  if (card.kind === "CONTRACT") return <ContractBody card={card} />;
  if (isTransferCard(card.kind)) return <TransferDetails view={transferViewFromCard(card)} />;
  return <OtherBody card={card} />;
}
