import { cn } from "cn";

import type { ReactNode } from "react";

/** One column of the table of a business paper; the one without a `width` takes what the others leave. */
export interface DocumentTableColumn {
  key: string;
  label: ReactNode;
  /** Tailwind width class: the layout is fixed, so the header sets every column. */
  width?: string;
  align?: "right";
  /** Stays in view when the table scrolls sideways; its cells take `DOC_CELL.pinned`. */
  pinned?: boolean;
}

/**
 * Cells of a document table (goods and fees of a quote, an order, a contract's schedule). The outer cells keep the
 * sheet's own margin (px-4), so the first column starts under the head's labels and the last one ends where the totals do.
 * Figures use the body font with even digits: the code font is for codes only.
 */
export const DOC_CELL = {
  td: "px-3 py-3 align-top first:pl-4 last:pr-4",
  /** The product, the fee: what the row is about. */
  name: "text-ink-primary font-medium break-words",
  number: "text-ink-primary text-right tabular-nums whitespace-nowrap",
  /** The second line of a cell: a code, a price per piece, a packing. */
  sub: "text-ink-secondary mt-0.5 block text-xs leading-4 tabular-nums",
  code: "font-[family-name:var(--font-mono)]",
  empty: "text-ink-tertiary",
  /** The first column of a table with one column per batch: it stays in view when the table scrolls sideways. */
  pinned: "bg-bg-surface sticky left-0 z-10",
} as const;

/** Rows that belong together (a line and its fees): one group, a hairline only between groups. */
export const DOC_GROUP_CLASS = "border-b border-(--table-line) last:border-b-0";

/**
 * The table of a `DocumentSheet`: no frame of its own (the sheet has it), widths set by its header. Narrower than
 * `minWidth` it scrolls sideways by itself, the page does not.
 */
export function DocumentTable({
  caption,
  columns,
  minWidth,
  children,
}: {
  caption: string;
  columns: readonly DocumentTableColumn[];
  /** Tailwind min-width class; a number of rem where the data decides how many columns there are. */
  minWidth: string | number;
  children: ReactNode;
}) {
  const counted = typeof minWidth === "number";
  return (
    <div className="overflow-x-auto">
      <table
        className={cn("w-full table-fixed text-sm", !counted && minWidth)}
        style={counted ? { minWidth: `${minWidth}rem` } : undefined}
      >
        <caption className="sr-only">{caption}</caption>
        <thead className="text-ink-primary bg-bg-subtle border-b border-(--table-line) text-xs">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  "px-3 py-2.5 text-left font-semibold whitespace-nowrap first:pl-4 last:pr-4",
                  column.align === "right" && "text-right",
                  column.pinned && "bg-bg-subtle sticky left-0 z-10",
                  column.width,
                )}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        {children}
      </table>
    </div>
  );
}
