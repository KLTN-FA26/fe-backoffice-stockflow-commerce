import { cn } from "cn";

import { CHAT_DEAL_DESIGN_KEY } from "@/constants/labels-chat-deal";

import { messageDealName } from "../../selectors-deal";

import type { ChatMessageDeal } from "../../schemas";

/**
 * The small deal tag (owner decision: every card shows it): the deal's numbers in mono, or "Thiết kế" in the body
 * font. Neutral on purpose: colour is kept for statuses.
 */
export function DealTagText({
  name,
  design,
  className,
}: {
  name: string;
  design: boolean;
  className?: string;
}) {
  return (
    <span
      title={name}
      className={cn(
        "border-border-default bg-bg-subtle text-ink-secondary inline-flex h-[1.125rem] max-w-full min-w-0 items-center rounded-full border px-1.5 text-[0.6875rem] leading-none font-medium whitespace-nowrap",
        !design && "font-[family-name:var(--font-mono)]",
        className,
      )}
    >
      <span className="truncate">{name}</span>
    </span>
  );
}

/** The tag of a message or a card, from its `deal` (contract §2). */
export function DealTag({
  deal,
  className,
}: {
  deal: Pick<ChatMessageDeal, "key" | "design" | "label" | "quoteNumber" | "orderNumber">;
  className?: string;
}) {
  return (
    <DealTagText
      name={messageDealName(deal)}
      design={deal.design || deal.key === CHAT_DEAL_DESIGN_KEY}
      className={className}
    />
  );
}
