import { ADMIN_ROUTES } from "@/constants";
import { CHAT_SAMPLE_CARD_LABELS as L } from "@/constants/labels-chat-actions";

import { sampleCardPayloadSchema } from "../../schemas";

import { CardFallback, CardOrderLink } from "./CardLine";

import type { ChatCard } from "../../schemas";

/**
 * `SAMPLE_APPROVAL` (kltn-docs 16 §4.5 steps 11–12, D137): the print sample round and, per SKU, the customer's answer —
 * approved, a reprint asked with what to change, or still waiting. Staff read it; only the customer answers.
 */
export function SampleApprovalCardBody({ card, text }: { card: ChatCard; text: string | null }) {
  const parsed = sampleCardPayloadSchema.safeParse(card.payload);
  if (!parsed.success) return <CardFallback text={text} />;
  const p = parsed.data;
  return (
    <div className="space-y-2">
      <p className="text-ink-primary text-[0.8125rem] font-medium">
        {L.round(p.roundNo, p.productionOrderCode ?? null)}
      </p>
      {p.skus.length > 0 && (
        <ul aria-label={L.skus} className="space-y-1 text-[0.8125rem]">
          {p.skus.map((item) => (
            <li key={item.productionOrderLineId ?? item.sku}>
              <span className="font-[family-name:var(--font-mono)]">{item.sku}</span>
              {item.name && <span className="text-ink-secondary"> · {item.name}</span>}
              <span className="text-ink-secondary">
                {" · "}
                {(item.answer && L.answers[item.answer]) ?? L.waiting}
              </span>
              {item.note && <p className="text-ink-tertiary text-xs">{L.note(item.note)}</p>}
            </li>
          ))}
        </ul>
      )}
      {p.salesOrderId && (
        <CardOrderLink href={ADMIN_ROUTES.orders.detail(p.salesOrderId)} label={L.open} />
      )}
    </div>
  );
}
