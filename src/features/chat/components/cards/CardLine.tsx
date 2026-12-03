import { ORDER_PERMISSIONS } from "@/constants";
import { PermittedLink } from "@/components/backoffice/PermittedLink";

import type { ReactNode } from "react";

/** The order number of a card (mono) with its permission-gated link to the order page section (D11). */
export function CardOrderLink({ href, label }: { href: string; label: ReactNode }) {
  return (
    <PermittedLink
      permission={ORDER_PERMISSIONS.viewPage}
      href={href}
      className="text-accent-text text-[0.8125rem] font-medium hover:underline"
      fallback={null}
    >
      {label}
    </PermittedLink>
  );
}

/** One fact line of a card: label left, value right (mono for numbers). */
export function CardFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[0.8125rem]">
      <span className="text-ink-tertiary">{label}</span>
      <span className="text-ink-primary font-[family-name:var(--font-mono)] tabular-nums">
        {children}
      </span>
    </div>
  );
}

/** A payload the schema does not know: the card's own text, never raw codes (BO-UX-6). */
export function CardFallback({ text }: { text: string | null }) {
  return text ? <p className="text-ink-secondary text-[0.8125rem]">{text}</p> : null;
}

export const orderNumberLine = (orderNumber: string) => (
  <p className="text-ink-primary font-[family-name:var(--font-mono)] text-[0.8125rem] font-semibold">
    {orderNumber}
  </p>
);
