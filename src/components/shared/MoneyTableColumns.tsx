"use client";

import { useRef, useState } from "react";
import { cn } from "cn";

import { MONEY_COLUMN_PRESETS, MONEY_NAME_MAX_WIDTH } from "@/constants/money-table";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import type { ReactNode } from "react";
import type { MoneyColumnKind } from "@/constants/money-table";
import type { ColumnDef } from "./DataTable";

/** The cell itself or any element in it is wider than its box: its text is cut by the ellipsis. */
function isTruncated(element: HTMLElement): boolean {
  return [element, ...element.querySelectorAll<HTMLElement>("*")].some(
    (node) => node.scrollWidth > node.clientWidth,
  );
}

/** A name on one line; cut with an ellipsis, the full text shows on hover only when it was cut. */
export function TruncatedCell({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [text, setText] = useState<string | null>(null);
  return (
    <TooltipProvider>
      <Tooltip
        open={text !== null}
        onOpenChange={(open) => {
          const element = ref.current;
          setText(open && element && isTruncated(element) ? (element.textContent ?? null) : null);
        }}
      >
        <TooltipTrigger asChild>
          <div
            ref={ref}
            className={cn(
              MONEY_NAME_MAX_WIDTH,
              "truncate [&_*]:max-w-full [&_*]:truncate [&_*]:whitespace-nowrap",
            )}
          >
            {children}
          </div>
        </TooltipTrigger>
        <TooltipContent className="max-w-96 whitespace-normal">{text}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** Free text on two lines at most; the whole text as the native tooltip when it is a string. */
function NoteCell({ children }: { children: ReactNode }) {
  return (
    <div
      className="line-clamp-2 whitespace-normal"
      title={typeof children === "string" ? children : undefined}
    >
      {children}
    </div>
  );
}

/** Kind of a column not named in `kinds`: by its key (actions / status), else right-aligned = money, else a name. */
function kindOf<T>(column: ColumnDef<T>, kinds: Partial<Record<string, MoneyColumnKind>>) {
  const named = kinds[column.key];
  if (named) return named;
  if (column.key === "actions") return "actions";
  if (column.key === "status") return "status";
  return column.align === "right" ? "money" : "name";
}

/**
 * Applies the shared money-table presets (K1) to a column list: width and wrapping per kind, money right-aligned, the
 * first column pinned left and the actions column pinned right (`DataTable`) when the table scrolls sideways, names
 * truncated to one line with a tooltip. Only layout changes: header, cell content, sorting and filters are kept.
 */
export function moneyTableColumns<T>(
  columns: ColumnDef<T>[],
  kinds: Partial<Record<string, MoneyColumnKind>> = {},
): ColumnDef<T>[] {
  return columns.map((column, index) => {
    const kind = kindOf(column, kinds);
    const preset = MONEY_COLUMN_PRESETS[kind];
    return {
      ...column,
      align: preset.align ?? column.align,
      className: cn(column.className, preset.className),
      headerClassName: cn(column.headerClassName, "whitespace-nowrap"),
      sticky: kind === "actions" ? "right" : index === 0 ? "left" : column.sticky,
      cell:
        kind === "name"
          ? (row: T) => <TruncatedCell>{column.cell(row)}</TruncatedCell>
          : kind === "note"
            ? (row: T) => <NoteCell>{column.cell(row)}</NoteCell>
            : column.cell,
    };
  });
}
