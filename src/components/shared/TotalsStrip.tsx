import { cn } from "cn";

import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "./fact-classes";

import type { ReactNode } from "react";

/**
 * What the rows of the table above add up to, at its right edge (the order's lines, the invoice's): the parts first, the
 * total last and larger (`strong`), so both papers read the same way.
 */
export function TotalsStrip({ children }: { children: ReactNode }) {
  return (
    <dl className="flex flex-wrap items-start justify-end gap-x-10 gap-y-3 border-t border-(--table-line) px-4 py-3 text-right">
      {children}
    </dl>
  );
}

export function TotalsFigure({
  label,
  strong = false,
  notes,
  children,
}: {
  label: string;
  strong?: boolean;
  /** What the figure is made of (`TotalsNote`), under it: never one more amount to add. */
  notes?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className={FACT_LABEL_CLASS}>{label}</dt>
      <dd className={cn(FACT_VALUE_CLASS, strong && "text-base font-semibold")}>{children}</dd>
      {notes}
    </div>
  );
}

export function TotalsNote({ children }: { children: ReactNode }) {
  return <dd className="text-ink-secondary text-xs tabular-nums">{children}</dd>;
}
