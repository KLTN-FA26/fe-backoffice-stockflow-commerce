import { cn } from "cn";

import { ADMIN_ROUTES } from "@/constants";
import {
  CHAT_PRODUCTION_CARD_LABELS as L,
  CHAT_PRODUCTION_STAGES,
} from "@/constants/labels-chat-actions";
import { formatDate } from "@/lib/format/date";

import { productionCardPayloadSchema } from "../../schemas";

import { CardFallback, CardOrderLink } from "./CardLine";

import type { ChatCard } from "../../schemas";

/**
 * D11.4: printing progress of one delivery batch — a stage stepper whose current stage is also named in words (never
 * colour alone), cartons arrived, expected date. No producer, no cost (17 BR-36).
 */
export function ProductionProgressCardBody({
  card,
  text,
}: {
  card: ChatCard;
  text: string | null;
}) {
  const parsed = productionCardPayloadSchema.safeParse(card.payload);
  if (!parsed.success) return <CardFallback text={text} />;
  const p = parsed.data;
  const reached = CHAT_PRODUCTION_STAGES.findIndex((stage) => stage === p.stage);
  return (
    <div className="space-y-2">
      <p className="text-ink-primary text-[0.8125rem] font-medium">
        {L.batch(p.batchSeq, p.orderNumber)}
      </p>
      {p.stage !== "STOPPED" && (
        <ol aria-label={L.progress} className="flex gap-1">
          {CHAT_PRODUCTION_STAGES.map((stage, index) => (
            <li
              key={stage}
              aria-current={index === reached ? "step" : undefined}
              title={L.stages[stage]}
              className={cn(
                "h-1.5 flex-1 rounded-full",
                index <= reached ? "bg-dot-special" : "bg-bg-muted",
              )}
            >
              <span className="sr-only">{L.stages[stage]}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="text-ink-secondary text-[0.8125rem]">{L.stages[p.stage]}</p>
      <p className="text-ink-tertiary text-xs tabular-nums">
        {L.cartons(p.cartonsReceived, p.cartonsOrdered)}
        {p.expectedCompletionDate && ` · ${L.expected(formatDate(p.expectedCompletionDate))}`}
      </p>
      <CardOrderLink href={ADMIN_ROUTES.orders.detail(p.orderId)} label={L.open} />
    </div>
  );
}
