"use client";

import {
  ADMIN_ROUTES,
  ORDER_PERMISSIONS,
  QUOTE_PERMISSIONS,
  QUOTE_STATUS_LABELS,
  SALES_CONTRACT_STATUS_LABELS,
} from "@/constants";
import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";
import { CONTRACT_TERMS_LABELS } from "@/constants/contract-esign";

import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { PermittedLink } from "@/components/backoffice/PermittedLink";

import { payloadNumber, payloadText } from "../selectors";
import { RevisionLine } from "./projects/RevisionLine";

import type { ChatCard } from "../schemas";

const LINK = "text-accent-text hover:underline";

const label = (labels: Readonly<Record<string, string>>, status: string | null) =>
  status ? labels[status] : undefined;

export function QuoteBody({ card }: { card: ChatCard }) {
  const quoteId = payloadText(card, "quoteId") ?? payloadText(card, "id");
  const total = payloadNumber(card, "acceptedTotal") ?? payloadNumber(card, "proposedTotal");
  const validUntil = payloadText(card, "validUntil");
  const status = label(QUOTE_STATUS_LABELS, payloadText(card, "status"));
  const orderId = payloadText(card, "convertedOrderId");
  const orderNumber = payloadText(card, "convertedOrderNumber");
  return (
    <div className="space-y-1">
      {payloadText(card, "number") && (
        <div className="font-[family-name:var(--font-mono)]">{payloadText(card, "number")}</div>
      )}
      {card.kind === "QUOTE" &&
        payloadText(card, "kind") === "SUPPLEMENT" &&
        payloadText(card, "baseNumber") && (
          <p>{L.supplement(payloadText(card, "baseNumber") ?? "")}</p>
        )}
      {card.kind === "CONTRACT" && payloadText(card, "amendedBy") && (
        <p>{L.amended(payloadText(card, "amendedBy") ?? "")}</p>
      )}
      {total != null && (
        <div className="tabular-nums">
          {formatMoney(total, payloadText(card, "currency") ?? "VND")}
        </div>
      )}
      <RevisionLine
        quote={{
          revising: card.payload?.revising === true,
          revisionCause: payloadText(card, "revisionCause"),
          revisionNote: payloadText(card, "revisionNote"),
        }}
      />
      {(status || validUntil) && (
        <div className="text-ink-secondary">
          {status}
          {status && validUntil && " · "}
          {validUntil && L.card.validUntil(formatDate(validUntil))}
        </div>
      )}
      <div className="flex flex-wrap gap-x-3">
        {quoteId && (
          <PermittedLink
            permission={QUOTE_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.quotes.detail(quoteId)}
            className={LINK}
            fallback={null}
          >
            {L.card.openQuote}
          </PermittedLink>
        )}
        {orderId && (
          <PermittedLink
            permission={ORDER_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.orders.detail(orderId)}
            className={LINK}
            fallback={
              orderNumber && (
                <span className="text-ink-secondary">{L.card.converted(orderNumber)}</span>
              )
            }
          >
            {L.card.openOrder(orderNumber ?? "")}
          </PermittedLink>
        )}
      </div>
    </div>
  );
}

/** Hợp đồng: số, tổng, trạng thái; link "Mở hợp đồng" tới khối hợp đồng của đơn (BO-UX-48). */
export function ContractBody({ card }: { card: ChatCard }) {
  const orderId = payloadText(card, "orderId");
  const total = payloadNumber(card, "totalAmount");
  const status = label(SALES_CONTRACT_STATUS_LABELS, payloadText(card, "status"));
  const review = payloadText(card, "termsReview");
  const reviewLabel =
    review && review !== "NONE" ? label(CONTRACT_TERMS_LABELS, review) : undefined;
  return (
    <div className="space-y-1">
      {payloadText(card, "number") && (
        <div className="font-[family-name:var(--font-mono)]">{payloadText(card, "number")}</div>
      )}
      {card.kind === "QUOTE" &&
        payloadText(card, "kind") === "SUPPLEMENT" &&
        payloadText(card, "baseNumber") && (
          <p>{L.supplement(payloadText(card, "baseNumber") ?? "")}</p>
        )}
      {card.kind === "CONTRACT" && payloadText(card, "amendedBy") && (
        <p>{L.amended(payloadText(card, "amendedBy") ?? "")}</p>
      )}
      {total != null && (
        <div className="tabular-nums">
          {formatMoney(total, payloadText(card, "currency") ?? "VND")}
        </div>
      )}
      {status && <div className="text-ink-secondary">{status}</div>}
      {reviewLabel && <div className="text-ink-secondary">{reviewLabel}</div>}
      {orderId && (
        <PermittedLink
          permission={ORDER_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.orders.contract(orderId)}
          className={LINK}
          fallback={null}
        >
          {L.card.openContract}
        </PermittedLink>
      )}
    </div>
  );
}
