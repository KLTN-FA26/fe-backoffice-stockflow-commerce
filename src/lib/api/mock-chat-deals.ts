/**
 * Chat by deal, option A — the mock's rules (only USE_MOCK=true), after `chat-deal-api.md`:
 * - §1 the deals the mock knows: the static ones of `mock-chat-deals-seed.ts`, and the real QT-20261120-9001 of "Ly logo
 *   xanh 2026" read live from the quote / order / contract stores (so its links open real mock pages);
 * - a card's deal from its payload (§1 table), a typed message's from what it was sent or tagged with;
 * - §2 the `deal` and `replyTo` views of a message; §1 turning a sent `deal` (key, quote or order id, `DESIGN`) into a key
 *   of the conversation's own project.
 * Pure over the records it is given: the routes (`mock-routes-chat-deals.ts`) hold the chat state.
 */

import { findWf02Order, orderTotal } from "./mock-contract-orders";
import { liveContractOf } from "./mock-contract-store";
import { CHAT_SEED } from "./mock-chat-seed";
import { staticDeals } from "./mock-chat-deals-seed";
import { MOCK_PROJECT_XANH } from "./mock-quote-project";
import { findMockQuote } from "./mock-quote-store";

import type { MockChatMessage, MockConversation } from "./mock-chat-seed";
import type { MockDealRecord } from "./mock-chat-deals-seed";

export const MOCK_DESIGN_DEAL = "DESIGN";

let seeded: MockDealRecord[] | null = null;

/** The deal of QT-20261120-9001 as the stores have it now (the walkthrough ties that quote to "Ly logo xanh 2026"). */
function liveXanhDeal(): MockDealRecord | null {
  const quote = findMockQuote(CHAT_SEED.quote);
  if (!quote) return null;
  const order = quote.convertedOrderId ? findWf02Order(quote.convertedOrderId) : undefined;
  const contract = order ? liveContractOf(order.orderId) : undefined;
  return {
    key: quote.id,
    customerId: quote.customerId,
    projectId: MOCK_PROJECT_XANH,
    quote: { id: quote.id, number: quote.quoteNumber, status: quote.status },
    order: order
      ? {
          id: order.orderId,
          number: order.orderNumber,
          status: order.status,
          total: orderTotal(order),
          currency: "VND",
        }
      : null,
    contract: contract
      ? { id: contract.id, number: contract.contractNumber, status: contract.status }
      : null,
    installments: null,
    shipping: order ? { deliveryBatches: 0, shipments: [] } : null,
    invoices: [],
  };
}

export function mockDeals(now = Date.now()): MockDealRecord[] {
  seeded ??= staticDeals(now);
  const live = liveXanhDeal();
  return live ? [live, ...seeded] : seeded;
}

export function resetMockDeals(now = Date.now()): void {
  seeded = staticDeals(now);
}

const text = (value: unknown) => (typeof value === "string" && value ? value : null);

const byQuote = (id: string | null) =>
  id ? mockDeals().find((deal) => deal.quote?.id === id || deal.key === id) : undefined;
const byOrder = (id: string | null) =>
  id ? mockDeals().find((deal) => deal.order?.id === id) : undefined;

/** §1 table: which deal a card belongs to, from its payload; none for a CSAT card or an open request. */
function cardDeal(card: NonNullable<MockChatMessage["card"]>): string | null {
  const p = card.payload;
  switch (card.kind) {
    case "QUOTE":
      return byQuote(text(p.quoteId) ?? text(p.id))?.key ?? null;
    case "QUOTE_REQUEST": {
      const merge = p.merge;
      const absorbed =
        typeof merge === "object" &&
        merge !== null &&
        "state" in merge &&
        merge.state === "ABSORBED"
          ? text((merge as { quoteId?: unknown }).quoteId)
          : null;
      return byQuote(text(p.quoteId) ?? absorbed)?.key ?? null;
    }
    case "SAMPLE_APPROVAL":
      return byOrder(text(p.salesOrderId))?.key ?? null;
    case "CSAT_SURVEY":
      return null;
    default:
      return byOrder(text(p.orderId))?.key ?? null;
  }
}

/** The deal key (or `DESIGN`) of a message: derived for a card, as sent or tagged otherwise. */
export function dealKeyOf(message: MockChatMessage): string | null {
  return message.card ? cardDeal(message.card) : (message.deal ?? null);
}

/** §2 `deal` of a message view; null = no deal. */
export function messageDealView(message: MockChatMessage) {
  const key = dealKeyOf(message);
  if (!key) return null;
  if (key === MOCK_DESIGN_DEAL)
    return {
      key,
      design: true,
      label: null,
      quoteId: null,
      quoteNumber: null,
      orderId: null,
      orderNumber: null,
    };
  const deal = mockDeals().find((d) => d.key === key);
  if (!deal) return null;
  return {
    key,
    design: false,
    label: dealLabel(deal),
    quoteId: deal.quote?.id ?? null,
    quoteNumber: deal.quote?.number ?? null,
    orderId: deal.order?.id ?? null,
    orderNumber: deal.order?.number ?? null,
  };
}

export const dealLabel = (deal: MockDealRecord) =>
  [deal.quote?.number, deal.order?.number].filter(Boolean).join(" · ") || null;

/** §2 `replyTo` of a message view, from the quoted message; null when it quotes nothing. */
export function replyToView(
  quoted: MockChatMessage | undefined,
  senderName: (id: string | null) => string | null,
) {
  if (!quoted) return null;
  const number = quoted.card ? text(quoted.card.payload.number) : null;
  const body = quoted.card || !quoted.body ? null : quoted.body;
  return {
    id: quoted.id,
    seq: quoted.seq,
    kind: quoted.kind,
    senderType: quoted.senderType,
    senderName: senderName(quoted.senderId),
    excerpt: body ? body.slice(0, 120) : null,
    cardKind: quoted.card?.kind ?? null,
    cardNumber: number,
    deleted: false,
  };
}

/**
 * §1: a sent `deal` — its key, the id of its quote or order, or `DESIGN` — as a key, when it is a deal of this
 * conversation's customer and of its project (the general conversation: a deal of no project); else null (404).
 */
export function resolveDeal(c: MockConversation, raw: string): string | null {
  if (raw === MOCK_DESIGN_DEAL) return MOCK_DESIGN_DEAL;
  const deal = mockDeals().find((d) => d.key === raw || d.quote?.id === raw || d.order?.id === raw);
  if (!deal || deal.customerId !== c.customerId) return null;
  return deal.projectId === (c.projectId ?? null) ? deal.key : null;
}

/** §5: a filter key the conversation may read (its customer's deal, or `DESIGN`); else null (404). */
export function readableDeal(c: MockConversation, raw: string): string | null {
  if (raw === MOCK_DESIGN_DEAL) return MOCK_DESIGN_DEAL;
  const deal = mockDeals().find((d) => d.key === raw);
  return deal && deal.customerId === c.customerId ? deal.key : null;
}
