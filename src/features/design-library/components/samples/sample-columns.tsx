"use client";

import Link from "next/link";

import {
  ADMIN_ROUTES,
  DESIGN_LIBRARY_LABELS as L,
  DESIGN_LIBRARY_STATUS_LABELS,
  LIBRARY_SAMPLE_LABELS as S,
  PRINT_METHOD_STATUS_TONE_KEY,
  SAMPLE_FAMILIES,
  SAMPLE_FAMILY_LABELS,
  SAMPLE_LAYOUT_LABELS,
} from "@/constants";

import { formatDateTime } from "@/lib/format/date";

import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";

import { SampleThumb } from "./SampleThumb";

import type { SampleFamily } from "@/constants";
import type { LibrarySample } from "@/features/design-library/types";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { RowAction } from "@/components/shared/RowActionsMenu";

/** Cột thứ tự ở từng loại sản phẩm, trùng khoá sắp xếp của BE. */
export const SAMPLE_PLACE_COLUMNS = {
  CUP: "cupPlace",
  BOWL: "bowlPlace",
  BOX: "boxPlace",
  BAG: "bagPlace",
} as const satisfies Record<SampleFamily, string>;

/** Khoá cột theo thứ tự; tên và thao tác luôn hiện. */
export const SAMPLE_COLUMNS = [
  "drawing",
  "name",
  "status",
  "layout",
  "cupPlace",
  "bowlPlace",
  "boxPlace",
  "bagPlace",
  "lastModifiedAt",
  "actions",
] as const;
export type SampleColumn = (typeof SAMPLE_COLUMNS)[number];
export const SAMPLE_LOCKED_COLUMNS: readonly SampleColumn[] = ["name", "actions"];
export const SAMPLE_COLUMN_LABELS: Record<SampleColumn, string> = S.col;

const { sampleDetail } = ADMIN_ROUTES.designLibrary;

const placeColumn = (family: SampleFamily): ColumnDef<LibrarySample> => ({
  key: SAMPLE_PLACE_COLUMNS[family],
  header: SAMPLE_FAMILY_LABELS[family],
  align: "right",
  sortable: true,
  cell: ({ placements }) => {
    const at = placements[family];
    return typeof at === "number" ? (
      <span className="tabular-nums">{at}</span>
    ) : (
      <span className="text-ink-tertiary">
        <span aria-hidden>–</span>
        <span className="sr-only">{S.notFor(SAMPLE_FAMILY_LABELS[family])}</span>
      </span>
    );
  },
});

export function sampleColumns(
  actionsOf: (row: LibrarySample) => readonly RowAction[],
): ColumnDef<LibrarySample>[] {
  return [
    {
      key: "drawing",
      header: S.col.drawing,
      className: "w-20",
      cell: (row) => (
        // Bấm hình cũng mở mẫu; bàn phím dừng một lần, ở tên
        <Link
          href={sampleDetail(row.id)}
          tabIndex={-1}
          className="bg-drawing-paper flex size-14 items-center justify-center overflow-hidden rounded-(--r-sm) p-1"
        >
          <SampleThumb sample={row} />
        </Link>
      ),
    },
    {
      key: "name",
      header: S.col.name,
      sortable: true,
      className: "min-w-40 whitespace-normal",
      cell: (row) => (
        <Link href={sampleDetail(row.id)} className="text-accent-text font-medium hover:underline">
          {row.name}
        </Link>
      ),
    },
    {
      key: "status",
      header: S.col.status,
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
      key: "layout",
      header: S.col.layout,
      sortable: true,
      cell: (row) => SAMPLE_LAYOUT_LABELS[row.layout],
    },
    ...SAMPLE_FAMILIES.map(placeColumn),
    {
      key: "lastModifiedAt",
      header: S.col.lastModifiedAt,
      sortable: true,
      cell: (row) => <span className="tabular-nums">{formatDateTime(row.lastModifiedAt)}</span>,
    },
    rowActionsColumn((row) => ({ label: L.rowMenu(row.name), actions: actionsOf(row) })),
  ];
}
