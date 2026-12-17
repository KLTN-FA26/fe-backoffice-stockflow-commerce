"use client";

import { Eye } from "lucide-react";

import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { formatVND } from "@/lib/format";

import {
  CELL,
  EMPTY_CELL,
  EmptyCell,
  codeCell,
  dateCell,
  textCell,
} from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { displayStatusOf } from "../../lifecycle";
import { PLATE_SET_ROUTES } from "../../pending-shared";
import { plateSetName } from "../../selectors";
import { PlateFeeTag, PlateSetStatusTag } from "../PlateSetTags";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PlateSet } from "../../types";

const L = PLATE_SET_LABELS;

export const PLATE_SET_COLUMN_KEYS = [
  "skus",
  "method",
  "holder",
  "status",
  "fee",
  "keepUntil",
  "units",
  "cost",
  "actions",
] as const;
export type PlateSetColumn = (typeof PLATE_SET_COLUMN_KEYS)[number];
export const LOCKED_PLATE_SET_COLUMNS: readonly PlateSetColumn[] = ["skus", "actions"];
export const PLATE_SET_COLUMN_LABELS: Record<PlateSetColumn, string> = L.column;

/** Ngày giữ đang áp: gia hạn nếu có, không thì ngày giữ theo cách in. */
const keptUntil = (row: PlateSet) => row.extendedUntil ?? row.keepUntil;

export function buildPlateSetColumns(onOpen: (row: PlateSet) => void): ColumnDef<PlateSet>[] {
  const col = L.column;
  return [
    codeCell<PlateSet>("skus", col.skus, plateSetName, { onClick: onOpen }),
    textCell<PlateSet>("method", col.method, (row) => row.methodCode),
    textCell<PlateSet>("holder", col.holder, (row) => row.holderName ?? EMPTY_CELL),
    {
      key: "status",
      header: col.status,
      className: "whitespace-nowrap",
      cell: (row) => <PlateSetStatusTag status={displayStatusOf(row)} />,
    },
    {
      key: "fee",
      header: col.fee,
      className: "whitespace-nowrap",
      cell: (row) => <PlateFeeTag state={row.feeState} />,
    },
    dateCell<PlateSet>("keepUntil", col.keepUntil, keptUntil),
    {
      key: "units",
      header: col.units,
      align: "right",
      cell: (row) => (
        <span className={CELL.number}>{row.unitsPrinted.toLocaleString("vi-VN")}</span>
      ),
    },
    {
      key: "cost",
      header: col.cost,
      align: "right",
      cell: (row) =>
        row.cost == null ? (
          <EmptyCell />
        ) : (
          <span className={CELL.number}>{formatVND(row.cost)}</span>
        ),
    },
    rowActionsColumn<PlateSet>(
      (row) => ({
        label: L.rowActions(plateSetName(row)),
        actions: [{ label: L.viewDetail, icon: Eye, href: PLATE_SET_ROUTES.detail(row.id) }],
      }),
      "actions",
    ),
  ];
}
