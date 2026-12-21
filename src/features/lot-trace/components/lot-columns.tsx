"use client";

import { Eye } from "lucide-react";

import { formatDate } from "@/lib/format/date";

import {
  ColumnFilterButton,
  HeaderOptionFilter,
  withHeaderFilters,
} from "@/components/shared/ColumnHeaderFilter";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { LOT_TRACE_LABELS } from "../labels";
import { originText, receivingWarehouseText, unitsText } from "../selectors";

import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { Lot } from "../types";
import type { LotTraceFilterState } from "./useLotTraceFilters";

const L = LOT_TRACE_LABELS;
const C = L.columns;
const F = L.filters;
const NUM = "tabular-nums whitespace-nowrap";

export const LOT_COLUMN_KEYS = [
  "lotNumber",
  "sku",
  "origin",
  "warehouse",
  "receivedAt",
  "received",
  "onHand",
  "held",
  "actions",
] as const;
export type LotColumn = (typeof LOT_COLUMN_KEYS)[number];
/** Mã lô (mở chi tiết) và Thao tác luôn hiện (data-table-mode-a §4.2). */
export const LOT_LOCKED_COLUMNS: readonly LotColumn[] = ["lotNumber", "actions"];
export const LOT_COLUMN_LABELS: Record<LotColumn, string> = C;

/** Cột danh sách lô (§E10). Bấm dòng hoặc ⋯ → chi tiết lô. */
function lotColumns(open: (lot: Lot) => void): (ColumnDef<Lot> & { key: LotColumn })[] {
  return [
    {
      key: "lotNumber",
      header: C.lotNumber,
      cell: (lot) => <span className="font-mono whitespace-nowrap">{lot.lotNumber ?? "—"}</span>,
    },
    {
      key: "sku",
      header: C.sku,
      // A long SKU wraps after a hyphen only; origin and warehouse wrap too, so real values fit 1160px at 1440
      className: "min-w-28 whitespace-normal",
      cell: (lot) => <span className="block max-w-44 font-mono break-words">{lot.sku}</span>,
    },
    {
      key: "origin",
      header: C.origin,
      className: "min-w-32 whitespace-normal",
      cell: (lot) => originText(lot),
    },
    {
      key: "warehouse",
      header: C.warehouse,
      className: "min-w-24 whitespace-normal",
      cell: (lot) => receivingWarehouseText(lot),
    },
    {
      key: "receivedAt",
      header: C.receivedAt,
      cell: (lot) => (
        <span className={NUM}>{lot.receivedAt ? formatDate(lot.receivedAt) : "—"}</span>
      ),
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
      wrapHeader: true,
      cell: (lot) => <span className={NUM}>{unitsText(lot.onHand)}</span>,
    },
    {
      key: "held",
      header: C.held,
      align: "right",
      cell: (lot) => <span className={NUM}>{unitsText(lot.held)}</span>,
    },
    // Một nút "⋯" (backoffice-erp-ui A6) — chỉ xem chi tiết
    {
      ...rowActionsColumn<Lot>((lot) => ({
        label: L.rowActions(lot.lotNumber ?? lot.sku),
        actions: [{ label: L.viewDetail, icon: Eye, onSelect: () => open(lot) }],
      })),
      key: "actions",
    },
  ];
}

/**
 * Cột đang hiện + lọc trên header (backoffice-erp-ui A5) — đều là tham số BE: SKU (`sku`, gõ chữ), Kho nhận
 * (`warehouseId`, chọn một). Kho chỉ có nút lọc khi có lựa chọn.
 */
export function buildLotColumns({
  visible,
  s,
  warehouses,
  open,
}: {
  visible: readonly LotColumn[];
  s: LotTraceFilterState;
  warehouses: HeaderFilterOption[];
  open: (lot: Lot) => void;
}): ColumnDef<Lot>[] {
  return withHeaderFilters(
    lotColumns(open).filter((c) => visible.includes(c.key)),
    {
      sku: (
        <ColumnFilterButton
          label={C.sku}
          value={s.values.sku ?? ""}
          placeholder={F.skuSearch}
          onChange={(value) => s.set("sku", value)}
        />
      ),
      warehouse: warehouses.length > 0 && (
        <HeaderOptionFilter
          label={C.warehouse.toLocaleLowerCase("vi")}
          value={s.values.warehouseId}
          options={warehouses}
          onChange={(value) => s.set("warehouseId", value)}
          searchPlaceholder={F.warehouseSearch}
          emptyLabel={F.noWarehouse}
        />
      ),
    },
  );
}
