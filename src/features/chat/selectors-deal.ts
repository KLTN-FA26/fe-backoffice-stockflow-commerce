/**
 * Chat by deal, option A — pure reading (owner decisions 2026-12-05, contract `chat-deal-api.md`): the filter row's
 * form, a deal's name and short status, the deal a newly typed message joins, who may tag a message later, and the
 * words of a quoted message.
 */

import { CHAT_PERMISSIONS, QUOTE_STATUS_LABELS } from "@/constants";
import { CHAT_DEAL_DESIGN_KEY, CHAT_DEAL_LABELS as L } from "@/constants/labels-chat-deal";
import { CHAT_DEAL_MENU_FROM } from "@/constants/numbers";
import { REPORT_ORDER_STATUS_TO_FE } from "@/constants/reporting";

import { cardKindLabel } from "./card-view";
import { chatStatusWord } from "./inbox-view";
import { inCharge } from "./lifecycle";
import { isInternalNote } from "./selectors";

import type { PermissionCode } from "@/lib/auth";
import type {
  ChatConversation,
  ChatDeal,
  ChatMessage,
  ChatMessageDeal,
  ChatReplyTo,
} from "./schemas";

/** The thread's filter: null = "Tất cả", `DESIGN` = "Thiết kế", else a deal key. */
export type DealFilter = string | null;

/** Owner decision: one chip per deal under {@link CHAT_DEAL_MENU_FROM} deals, a single dropdown from there on. */
export function dealFilterForm(dealCount: number): "chips" | "menu" {
  return dealCount >= CHAT_DEAL_MENU_FROM ? "menu" : "chips";
}

/** A deal's name: the BE's visible numbers ("QT-… · SO-…"), else its quote or order number. */
export function dealName(deal: Pick<ChatDeal, "label" | "quote" | "order">): string {
  return deal.label ?? deal.quote?.number ?? deal.order?.number ?? L.unnamed;
}

/** The tag of a message: "Thiết kế" for the design topic, else the deal's numbers. */
export function messageDealName(
  deal: Pick<ChatMessageDeal, "key" | "design" | "label" | "quoteNumber" | "orderNumber">,
): string {
  if (deal.design || deal.key === CHAT_DEAL_DESIGN_KEY) return L.design;
  return deal.label ?? deal.quoteNumber ?? deal.orderNumber ?? L.unnamed;
}

/** The name of whatever the filter is on (a chip, the composer's "Gắn:" chip). */
export function filterName(filter: string, deals: readonly ChatDeal[]): string {
  if (filter === CHAT_DEAL_DESIGN_KEY) return L.design;
  const deal = deals.find((d) => d.key === filter);
  return deal ? dealName(deal) : L.unnamed;
}

const QUOTE_TONE_KEY: Readonly<Record<string, string>> = {
  DRAFT: "Draft",
  SENT: "Sent",
  CHANGES_REQUESTED: "Pending",
  ACCEPTED: "Completed",
  CONVERTED: "Completed",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
};

/**
 * A deal's short status (the dropdown item, the dossier block): the order's once there is one, else the quote's. Words
 * from the existing status labels, the tone from a status-map key (never hand-picked colours).
 */
export function dealStage(deal: Pick<ChatDeal, "quote" | "order">): {
  label: string;
  toneKey: string;
} | null {
  if (deal.order) {
    const fe = (REPORT_ORDER_STATUS_TO_FE as Readonly<Record<string, string>>)[deal.order.status];
    return {
      label: chatStatusWord(deal.order.status) ?? deal.order.status,
      toneKey: fe ?? "Draft",
    };
  }
  if (deal.quote) {
    const label = (QUOTE_STATUS_LABELS as Readonly<Record<string, string>>)[deal.quote.status];
    return {
      label: label ?? deal.quote.status,
      toneKey: QUOTE_TONE_KEY[deal.quote.status] ?? "Draft",
    };
  }
  return null;
}

/**
 * The deal a message typed now joins (owner decision): a quoted message's deal wins (the BE applies it from
 * `replyToId`); else the filter's deal, unless "×" dropped it for this message; else none. `deal` is sent beside a
 * reply too: the BE ignores it when the quoted message has a deal, and uses it when the quoted one has none.
 */
export function outgoingDeal(input: {
  reply: Pick<ChatMessage, "id"> | null;
  filter: DealFilter;
  dropped: boolean;
}): { replyToId: string | null; deal: string | null } {
  return {
    replyToId: input.reply?.id ?? null,
    deal: input.filter && !input.dropped ? input.filter : null,
  };
}

/** The tag the composer shows for the message being typed (the quoted message's deal first). */
export function composerTag(input: {
  reply: Pick<ChatMessage, "deal"> | null;
  filter: DealFilter;
  dropped: boolean;
  deals: readonly ChatDeal[];
}): { name: string; design: boolean } | null {
  const quoted = input.reply?.deal;
  if (quoted)
    return {
      name: messageDealName(quoted),
      design: quoted.design || quoted.key === CHAT_DEAL_DESIGN_KEY,
    };
  if (!input.filter || input.dropped) return null;
  return {
    name: filterName(input.filter, input.deals),
    design: input.filter === CHAT_DEAL_DESIGN_KEY,
  };
}

/** "Trả lời" is offered on every message a person or a card wrote; never on a system line or a deleted message. */
export function mayQuote(message: ChatMessage): boolean {
  return !message.deleted && (!!message.card || message.senderType !== "SYSTEM");
}

/**
 * "Gắn vào deal" (contract §4): only a person's text, file or internal note with no deal yet, by whoever steers the
 * conversation (the assignee or a chat supervisor, as for moving a message) with `chat-conversations:UPDATE`. UI-only:
 * the BE rechecks every rule.
 */
export function mayTagMessage(
  conversation: Pick<ChatConversation, "assignedAgentId" | "status" | "mergedIntoId"> | undefined,
  message: ChatMessage,
  meId: string | null,
  can: (code: PermissionCode) => boolean,
): boolean {
  return (
    !!conversation &&
    !!meId &&
    inCharge(conversation, meId, can) &&
    can(CHAT_PERMISSIONS.update) &&
    conversation.status !== "CLOSED" &&
    !conversation.mergedIntoId &&
    !message.deal &&
    !message.deleted &&
    !message.card &&
    message.senderType !== "SYSTEM" &&
    (message.kind === "TEXT" || message.kind === "ATTACHMENT" || isInternalNote(message))
  );
}

/** The words of a quoted message: a card's kind and number, a deleted message, a file, else its excerpt. */
export function quotedText(quoted: ChatReplyTo): string {
  if (quoted.deleted) return L.quotedDeleted;
  if (quoted.cardKind)
    return L.quotedCard(cardKindLabel(quoted.cardKind), quoted.cardNumber ?? null);
  return quoted.excerpt ?? L.quotedFile;
}

/** The same words for a message of the thread (the composer's "Trả lời" chip, before the BE's `replyTo` exists). */
export function quotedTextOf(message: ChatMessage): string {
  if (message.deleted) return L.quotedDeleted;
  if (message.card) {
    const number = message.card.payload?.number;
    return L.quotedCard(
      cardKindLabel(message.card.kind),
      typeof number === "string" ? number : null,
    );
  }
  return message.body ?? message.attachments[0]?.fileName ?? L.quotedFile;
}

/** Share of the installments paid, 0–100, for the dossier's bar. */
export function paidPercent(
  installments: Pick<NonNullable<ChatDeal["installments"]>, "paid" | "total">,
) {
  return installments.total > 0
    ? Math.round((Math.min(installments.paid, installments.total) / installments.total) * 100)
    : 0;
}
