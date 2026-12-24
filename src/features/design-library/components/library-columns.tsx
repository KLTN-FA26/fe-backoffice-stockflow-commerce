"use client";

import { cn } from "cn";

import {
  DESIGN_LIBRARY_LABELS as L,
  DESIGN_LIBRARY_STATUS_LABELS,
  PRINT_METHOD_STATUS_TONE_KEY,
} from "@/constants";

import { formatDateTime } from "@/lib/format/date";

import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";

import { LibraryColours, LibraryDrawing } from "./LibraryDrawing";
import { LibraryTextThumb } from "./LibraryTextThumb";

import type { LibraryRow } from "@/features/design-library/types";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { RowAction } from "@/components/shared/RowActionsMenu";

/** Khoá cột theo thứ tự; tên và thao tác luôn hiện. Khoá trùng khoá sắp xếp của BE. */
export const LIBRARY_COLUMNS = [
  "drawing",
  "name",
  "group",
  "colourCount",
  "status",
  "sortOrder",
  "lastModifiedAt",
  "actions",
] as const;
export type LibraryColumn = (typeof LIBRARY_COLUMNS)[number];
export const LIBRARY_LOCKED_COLUMNS: readonly LibraryColumn[] = ["name", "actions"];
export const LIBRARY_COLUMN_LABELS: Record<LibraryColumn, string> = L.col;

export function libraryColumns(
  actionsOf: (row: LibraryRow) => readonly RowAction[],
): ColumnDef<LibraryRow>[] {
  return [
    {
      key: "drawing",
      header: L.col.drawing,
      className: "w-20",
      cell: (row) => (
        // Nền giấy xám nhạt, cả khi giao diện tối: thấy được cả phần màu trắng lẫn màu sẫm
        <span
          className={cn(
            "bg-drawing-paper flex h-14 items-center justify-center overflow-hidden rounded-(--r-sm) p-1",
            row.kind === "TEXT" ? "w-24" : "w-14",
          )}
        >
          {row.kind === "TEXT" ? (
            <LibraryTextThumb text={row} />
          ) : (
            <LibraryDrawing drawing={row} label={row.name} className="size-full" />
          )}
        </span>
      ),
    },
    {
      key: "name",
      header: L.col.name,
      sortable: true,
      className: "min-w-40 whitespace-normal",
      cell: (row) => <span className="text-ink-primary font-medium">{row.name}</span>,
    },
    { key: "group", header: L.col.group, sortable: true, cell: (row) => row.groupName },
    {
      key: "colourCount",
      header: L.col.colourCount,
      sortable: true,
      cell: (row) => (
        <span className="flex items-center gap-2">
          <span className="tabular-nums">{row.colourCount}</span>
          <LibraryColours colours={row.colours} />
        </span>
      ),
    },
    {
      key: "status",
      header: L.col.status,
      sortable: true,
      cell: (row) => (
        <StatusDot
          domain="order"
          status={PRINT_METHOD_STATUS_TONE_KEY[row.status]}
          label={DESIGN_LIBRARY_STATUS_LABELS[row.status]}
        />
      ),
    },
    {
      key: "sortOrder",
      header: L.col.sortOrder,
      align: "right",
      sortable: true,
      cell: (row) => <span className="tabular-nums">{row.sortOrder}</span>,
    },
    {
      key: "lastModifiedAt",
      header: L.col.lastModifiedAt,
      sortable: true,
      cell: (row) => <span className="tabular-nums">{formatDateTime(row.lastModifiedAt)}</span>,
    },
    rowActionsColumn((row) => ({ label: L.rowMenu(row.name), actions: actionsOf(row) })),
  ];
}
