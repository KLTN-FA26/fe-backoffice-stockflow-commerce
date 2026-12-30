import { cn } from "cn";

import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "./fact-classes";

import type { ReactNode } from "react";

/**
 * One business paper on one sheet (quote, order, contract): who and where on top, the lines in the middle, the money last.
 * The parts share a single frame and are told apart by hairlines only, so the page reads from top to bottom like the
 * printed paper and the grand total is always its last figure. Knows nothing of the business behind it.
 */
export function DocumentSheet({
  id,
  label,
  className,
  children,
}: {
  id?: string;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-label={label}
      className={cn(
        id && "scroll-mt-4",
        // Its own width decides the columns (`/sheet`): a folded menu or a side pane counts too.
        "border-border-default bg-bg-surface @container/sheet min-w-0 divide-y divide-(--table-line) overflow-hidden rounded-(--section-radius) border shadow-(--card-shadow)",
        className,
      )}
    >
      {children}
    </section>
  );
}

/**
 * The head of the paper: up to three columns of "label | value" facts, ruled off from each other. In two columns the third
 * takes the whole next row, so no empty cell is left beside it. `columns={2}`: two sides facing each other (seller and
 * buyer), never three.
 */
export function DocumentHead({
  label,
  columns = 3,
  children,
}: {
  label: string;
  columns?: 2 | 3;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        // -mr-px: the outline of the last column falls under the sheet's own border instead of beside it.
        "-mr-px grid grid-cols-1 gap-px @min-[44rem]/sheet:grid-cols-2",
        columns === 3 && "@min-[66rem]/sheet:grid-cols-3",
      )}
    >
      {children}
    </section>
  );
}

/** One column of the head: its rows, and `note` under them (a warning about what the column says). */
export function DocumentColumn({
  label,
  note,
  children,
}: {
  /** Name for screen readers: the rows' own labels say it on the page. */
  label: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className="min-w-0 space-y-3 px-4 py-4 outline outline-(color:--table-line) @min-[44rem]/sheet:nth-3:col-span-2 @min-[66rem]/sheet:nth-3:col-span-1"
    >
      {/* Every label starts on one line, every value on another: a fixed label column, in all three columns alike. */}
      <dl className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] gap-x-3 gap-y-2.5">
        {children}
      </dl>
      {note}
    </section>
  );
}

/** One fact. `field`: the value is an input, so the label stands on the input's line (h-9) instead of the text's. */
export function DocumentRow({
  label,
  field = false,
  strong = false,
  children,
}: {
  label: ReactNode;
  field?: boolean;
  /** The one fact the column is about (the customer's name). */
  strong?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <dt className={cn(FACT_LABEL_CLASS, "leading-5", field && "leading-9")}>{label}</dt>
      <dd className={cn(FACT_VALUE_CLASS, "min-w-0 leading-5", strong && "font-semibold")}>
        {children}
      </dd>
    </>
  );
}

/**
 * The foot of the paper: the totals at the bottom right, under the column they add up. `aside` holds what belongs beside
 * them (the amounts per delivery batch, a remark); in a narrow frame it goes above, so the total stays the last thing read.
 */
export function DocumentFoot({ aside, children }: { aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-start gap-x-12 gap-y-5 px-4 py-4 @min-[60rem]/sheet:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-4 empty:hidden">{aside}</div>
      <div className="min-w-0 @min-[60rem]/sheet:col-start-2">{children}</div>
    </div>
  );
}
