"use client";

import { Eye } from "lucide-react";

import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { ADMIN_ROUTES } from "@/constants";
import { formatVND } from "@/lib/format";

import {
  CELL,
  EMPTY_CELL,
  EmptyCell,
  codeCell,
  dateCell,
  stackCell,
  textCell,
} from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { displayStatusOf } from "../../lifecycle";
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
  "unitPrice",
  "cost",
  "actions",
] as const;
export type PlateSetColumn = (typeof PLATE_SET_COLUMN_KEYS)[number];
export const LOCKED_PLATE_SET_COLUMNS: readonly PlateSetColumn[] = ["skus", "actions"];
export const PLATE_SET_COLUMN_LABELS: Record<PlateSetColumn, string> = L.column;

/** Ngày giữ đang áp: gia hạn nếu có, không thì ngày giữ theo cách in. */
const keptUntil = (row: PlateSet) => row.extendedUntil ?? row.keepUntil;

/** `methodName`: the print method's Vietnamese name for its code (`usePrintMethodNames`), never the bare code. */
export function buildPlateSetColumns(
  onOpen: (row: PlateSet) => void,
  methodName: (code: string) => string = (code) => code,
): ColumnDef<PlateSet>[] {
  const col = L.column;
  return [
    codeCell<PlateSet>("skus", col.skus, plateSetName, { onClick: onOpen }),
    textCell<PlateSet>("method", col.method, (row) => methodName(row.methodCode)),
    stackCell<PlateSet>(
      "holder",
      col.holder,
      (row) => row.holderWorkshopName ?? EMPTY_CELL,
      (row) => row.holderWarehouseName,
    ),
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
      key: "unitPrice",
      header: col.unitPrice,
      align: "right",
      cell: (row) =>
        row.unitPrice == null ? (
          <EmptyCell />
        ) : (
          <span className={CELL.number}>{formatVND(row.unitPrice)}</span>
        ),
    },
    {
      key: "cost",
      header: col.cost,
      align: "right",
      cell: (row) =>
        row.cost == null ? (
          <span className="text-warning-ink text-[0.8125rem] whitespace-nowrap">
            {L.detail.noCost}
          </span>
        ) : (
          <span className={CELL.number}>{formatVND(row.cost)}</span>
        ),
    },
    rowActionsColumn<PlateSet>(
      (row) => ({
        label: L.rowActions(plateSetName(row)),
        actions: [{ label: L.viewDetail, icon: Eye, href: ADMIN_ROUTES.plateSets.detail(row.id) }],
      }),
      "actions",
    ),
  ];
}
