import { Fragment } from "react";

import { CELL } from "./column-helpers";

import type { ReactNode } from "react";

/** One line of `ConfirmFacts`: its label and what it says. */
export type ConfirmFact = readonly [label: string, value: ReactNode];

/**
 * What a confirm dialog is about, at its top: the page behind is dimmed, so whose document it is and how much it is worth
 * are said here, label beside value. A line without a value is left out.
 */
export function ConfirmFacts({ facts }: { facts: readonly ConfirmFact[] }) {
  const shown = facts.filter(
    ([, value]) => value != null && value !== "" && typeof value !== "boolean",
  );
  if (shown.length === 0) return null;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[0.8125rem]">
      {shown.map(([label, value]) => (
        <Fragment key={label}>
          <dt className="text-ink-secondary">{label}</dt>
          <dd className="text-ink-primary min-w-0 tabular-nums">{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

export interface ConfirmRow {
  key: string;
  title: ReactNode;
  /** Which part of the title's subject the row is about. */
  sub?: ReactNode;
  value?: ReactNode;
  /** What the value is measured against. */
  against?: ReactNode;
  /** Prose of its own, under the title and across the row. */
  text?: string;
}

/**
 * What a decision lets through, one row each. Many of them scroll here, never the dialog's note and buttons; the region
 * takes the focus so the keyboard scrolls it too.
 */
export function ConfirmRows({ label, rows }: { label: string; rows: readonly ConfirmRow[] }) {
  if (rows.length === 0) return null;
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="border-border-default focus-visible:ring-brand max-h-44 overflow-y-auto rounded-(--section-radius) border focus-visible:ring-2 focus-visible:outline-none"
    >
      <ul className="divide-y divide-[var(--table-line)]">
        {rows.map((row) => (
          <li key={row.key} className="px-3 py-2">
            <div className="flex items-start justify-between gap-3">
              <span className="min-w-0">
                <span className={`${CELL.name} block`}>{row.title}</span>
                {row.sub && <span className={`${CELL.sub} block`}>{row.sub}</span>}
              </span>
              {(row.value || row.against) && (
                <span className="shrink-0 text-right">
                  <span className={`${CELL.name} flex items-center justify-end gap-2 tabular-nums`}>
                    {row.value}
                  </span>
                  {row.against && (
                    <span className={`${CELL.sub} block tabular-nums`}>{row.against}</span>
                  )}
                </span>
              )}
            </div>
            {row.text && (
              <p className="text-ink-secondary mt-1 text-[0.8125rem] whitespace-pre-wrap">
                {row.text}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
