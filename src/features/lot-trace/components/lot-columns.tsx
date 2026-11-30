"use client";

import { formatDate } from "@/lib/format/date";

import { LOT_TRACE_LABELS } from "../labels";
import { originText, receivingWarehouseText, unitsText } from "../selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { Lot } from "../types";

const C = LOT_TRACE_LABELS.columns;
const NUM = "tabular-nums whitespace-nowrap";

/** Cột danh sách lô (§E10). Bấm dòng → chi tiết lô. */
export const LOT_COLUMNS: ColumnDef<Lot>[] = [
  {
    key: "lotNumber",
    header: C.lotNumber,
    cell: (lot) => <span className="font-mono whitespace-nowrap">{lot.lotNumber ?? "—"}</span>,
  },
  {
    key: "sku",
    header: C.sku,
    cell: (lot) => <span className="font-mono whitespace-nowrap">{lot.sku}</span>,
  },
  { key: "origin", header: C.origin, cell: (lot) => originText(lot) },
  { key: "warehouse", header: C.warehouse, cell: (lot) => receivingWarehouseText(lot) },
  {
    key: "receivedAt",
    header: C.receivedAt,
    cell: (lot) => <span className={NUM}>{lot.receivedAt ? formatDate(lot.receivedAt) : "—"}</span>,
  },
  {
    key: "received",
    header: C.received,
    align: "right",
    cell: (lot) => <span className={NUM}>{unitsText(lot.receivedQuantity)}</span>,
  },
  {
    key: "onHand",
    header: C.onHand,
    align: "right",
    cell: (lot) => <span className={NUM}>{unitsText(lot.onHand)}</span>,
  },
  {
    key: "held",
    header: C.held,
    align: "right",
    cell: (lot) => <span className={NUM}>{unitsText(lot.held)}</span>,
  },
];
