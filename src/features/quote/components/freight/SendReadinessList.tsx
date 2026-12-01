import { CheckCircle2, CircleDashed } from "lucide-react";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import type { FreightReadinessItem } from "@/features/quote/freight-selectors";

const R = QUOTE_FORM_LABELS.sendReadiness;

/**
 * What a send still needs for the shipping fee (14 BR-38 mới / BR-34, HOP-DONG-API shipping-fee-2026-12-01 §1.7–§1.8):
 * the delivery address, the origin warehouse, every line's surcharge, an estimate matching the quote. Shown before Sales
 * send — on the form and in the send dialog — so a refusal is never the first they hear of it. Icon + words: the tone is
 * on the icon only, the text stays ink (design-tokens a11y).
 */
export function SendReadinessList({ items }: { items: readonly FreightReadinessItem[] }) {
  return (
    <section aria-label={R.title} className="space-y-1">
      <h3 className="text-ink-secondary text-xs font-medium">{R.title}</h3>
      <ul className="space-y-0.5 text-xs">
        {items.map((item) => (
          <li key={item.key} className="text-ink-primary flex items-center gap-1.5">
            {item.ok ? (
              <CheckCircle2 className="text-dot-positive size-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <CircleDashed className="text-dot-warning size-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {R[item.key]}
              <span className="sr-only">{` — ${item.ok ? R.done : R.missing}`}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
