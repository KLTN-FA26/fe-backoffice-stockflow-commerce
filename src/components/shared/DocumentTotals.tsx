import { cn } from "cn";

import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "./fact-classes";

import type { ReactNode } from "react";

/** What the lines add up to: the parts first, the grand total last and largest (`DocumentTotal strong`). */
export function DocumentTotals({
  label,
  live = false,
  children,
}: {
  label: string;
  /** The figures move while the person types: read out politely. */
  live?: boolean;
  children: ReactNode;
}) {
  return (
    <dl
      aria-label={label}
      aria-live={live ? "polite" : undefined}
      // No column gap: the rule above the grand total runs under both the names and the figures.
      className="ml-auto grid w-full max-w-[22rem] grid-cols-[1fr_auto] gap-y-2"
    >
      {children}
    </dl>
  );
}

/** A remark under the name of a total (`DocumentTotal.notes`). */
export function DocumentTotalNote({ children }: { children: ReactNode }) {
  return (
    <span className="text-ink-secondary block text-xs leading-4 font-normal tabular-nums">
      {children}
    </span>
  );
}

export function DocumentTotal({
  label,
  strong = false,
  muted = false,
  notes,
  children,
}: {
  label: string;
  strong?: boolean;
  /** Not a figure yet ("tính khi lưu"): set back, never read as an amount. */
  muted?: boolean;
  /** What the figure is made of, small under its label: never one more amount to add. */
  notes?: ReactNode;
  children: ReactNode;
}) {
  // A rule above the grand total only: it closes the sum, as on a printed invoice. Standing alone it closes nothing.
  const rule =
    strong &&
    "not-first-of-type:mt-1 not-first-of-type:border-t not-first-of-type:border-(--table-line) not-first-of-type:pt-3";
  return (
    <>
      <dt
        className={cn(
          strong ? "text-ink-primary text-sm leading-7 font-semibold" : FACT_LABEL_CLASS,
          rule,
        )}
      >
        {label}
        {notes}
      </dt>
      <dd
        className={cn(
          FACT_VALUE_CLASS,
          "pl-6 text-right whitespace-nowrap",
          strong && "text-xl leading-7 font-semibold",
          muted && "text-ink-tertiary text-sm font-normal",
          rule,
        )}
      >
        {children}
      </dd>
    </>
  );
}
