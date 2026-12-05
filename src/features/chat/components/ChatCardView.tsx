"use client";

import { cardKindLabel, cardStateView } from "../card-view";

import { CancellationRequestCardBody } from "./cards/CancellationRequestCardBody";
import { DeliveryFailureCardBody } from "./cards/DeliveryFailureCardBody";
import { ProductionProgressCardBody } from "./cards/ProductionProgressCardBody";
import { ReturnRequestCardBody } from "./cards/ReturnRequestCardBody";
import { SampleApprovalCardBody } from "./cards/SampleApprovalCardBody";
import { ChatStatusPill } from "./ChatStatusPill";
import { DealTag } from "./deals/DealTag";
import { DocumentCardBody } from "./DocumentCardBody";
import { QuoteRequestCardBody } from "./QuoteRequestCardBody";

import type { ChatCard, ChatMessage } from "../schemas";
import type { QuoteGate } from "./QuoteRequestCardBody";

export type { QuoteGate } from "./QuoteRequestCardBody";

function Body({
  message,
  card,
  quoteGate,
}: {
  message: ChatMessage;
  card: ChatCard;
  quoteGate: QuoteGate;
}) {
  const text = message.body ?? null;
  switch (card.kind) {
    case "QUOTE_REQUEST":
      return <QuoteRequestCardBody message={message} card={card} quoteGate={quoteGate} />;
    case "CANCELLATION_REQUEST":
      return <CancellationRequestCardBody card={card} text={text} />;
    case "RETURN_REQUEST":
      return <ReturnRequestCardBody card={card} text={text} />;
    case "DELIVERY_FAILURE":
      return <DeliveryFailureCardBody card={card} text={text} />;
    case "PRODUCTION_PROGRESS":
      return <ProductionProgressCardBody card={card} text={text} />;
    case "SAMPLE_APPROVAL":
      return <SampleApprovalCardBody card={card} text={text} />;
    default:
      return <DocumentCardBody card={card} />;
  }
}

/**
 * A card in the thread (the mockup's `.doc`), rendered by `card.kind` + `payload` + `state`: kind and state in words
 * (BO-UX-48, a status pill), unknown kinds / states as neutral words, never a BE code (BO-UX-6). Staff never act for
 * the customer on a card.
 */
export function ChatCardView({
  message,
  quoteGate,
}: {
  message: ChatMessage;
  quoteGate: QuoteGate;
}) {
  const card = message.card;
  if (!card) return null;
  const state = cardStateView(card);
  return (
    <div className="border-border-default bg-bg-surface space-y-2 rounded-(--card-radius) border px-3.5 py-3 text-[0.8125rem] shadow-(--sh-sm)">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ink-tertiary text-xs">{cardKindLabel(card.kind)}</span>
        {message.deal && <DealTag deal={message.deal} />}
        <ChatStatusPill toneKey={state.toneKey} label={state.label} className="ml-auto" />
      </div>
      <Body message={message} card={card} quoteGate={quoteGate} />
    </div>
  );
}
