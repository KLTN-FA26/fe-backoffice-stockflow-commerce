"use client";

import Link from "next/link";

import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { PLATE_FEE_STATE_LABELS } from "@/constants/labels-quote-costing";
import { ADMIN_ROUTES } from "@/constants";
import { formatVND } from "@/lib/format";

import { CELL, EmptyCell, dateCell, stackCell, textCell } from "@/components/shared/column-helpers";

import { displayStatusOf } from "../../lifecycle";
import { plateSetName } from "../../selectors";
import { PlateSetStatusTag } from "../PlateSetTags";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PlateSet } from "../../types";

const L = PLATE_SET_LABELS;

export const PLATE_SET_COLUMN_KEYS = [
  "skus",
  "status",
  "method",
  "holder",
  "fee",
  "keepUntil",
  "units",
  "unitPrice",
  "cost",
] as const;
export type PlateSetColumn = (typeof PLATE_SET_COLUMN_KEYS)[number];
export const LOCKED_PLATE_SET_COLUMNS: readonly PlateSetColumn[] = ["skus"];
export const PLATE_SET_COLUMN_LABELS: Record<PlateSetColumn, string> = L.column;

/** Ngày giữ đang áp: gia hạn nếu có, không thì ngày giữ theo cách in. */
const keptUntil = (row: PlateSet) => row.extendedUntil ?? row.keepUntil;

/** `methodName`: the print method's Vietnamese name for its code (`usePrintMethodNames`), never the bare code. */
export function buildPlateSetColumns(
  methodName: (code: string) => string = (code) => code,
): ColumnDef<PlateSet>[] {
  const col = L.column;
  return [
    {
      key: "skus",
      header: col.skus,
      cell: (row) => (
        <Link
          href={ADMIN_ROUTES.plateSets.detail(row.id)}
          className={`${CELL.code} hover:underline`}
          onClick={(event) => event.stopPropagation()}
        >
          {plateSetName(row)}
        </Link>
      ),
    },
    {
      key: "status",
      header: col.status,
      className: "whitespace-nowrap",
      cell: (row) => <PlateSetStatusTag status={displayStatusOf(row)} />,
    },
    textCell<PlateSet>("method", col.method, (row) => methodName(row.methodCode)),
    stackCell<PlateSet>(
      "holder",
      col.holder,
      (row) => row.holderWorkshopName,
      (row) => row.holderWarehouseName,
    ),
    textCell<PlateSet>("fee", col.fee, (row) => PLATE_FEE_STATE_LABELS[row.feeState]),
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
  ];
}
