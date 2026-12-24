"use client";

import Link from "next/link";

import { formatDate } from "@/lib/format/date";

import {
  ColumnFilterButton,
  HeaderOptionFilter,
  withHeaderFilters,
} from "@/components/shared/ColumnHeaderFilter";
import { CodeText } from "@/components/shared/CodeText";
import { CELL } from "@/components/shared/column-helpers";

import { LOT_TRACE_LABELS } from "../labels";
import { lotDetailHref, originText, receivingWarehouseText, unitsText } from "../selectors";

import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { Lot } from "../types";
import type { LotTraceFilterState } from "./useLotTraceFilters";

const L = LOT_TRACE_LABELS;
const C = L.columns;
const F = L.filters;

export const LOT_COLUMN_KEYS = [
  "lotNumber",
  "sku",
  "origin",
  "warehouse",
  "receivedAt",
  "received",
  "onHand",
  "held",
] as const;
export type LotColumn = (typeof LOT_COLUMN_KEYS)[number];
/** Mã lô (mở chi tiết) luôn hiện (data-table-mode-a §4.2). */
export const LOT_LOCKED_COLUMNS: readonly LotColumn[] = ["lotNumber"];
export const LOT_COLUMN_LABELS: Record<LotColumn, string> = C;

/** Cột danh sách lô (§E10). Bấm mã lô hoặc dòng → chi tiết lô. */
function lotColumns(
  warehouseId: string | null | undefined,
): (ColumnDef<Lot> & { key: LotColumn })[] {
  return [
    {
      key: "lotNumber",
      header: C.lotNumber,
      cell: (lot) => (
        <Link
          href={lotDetailHref(lot.lotId, warehouseId)}
          aria-label={L.openLot(lot.lotNumber ?? lot.sku)}
          className={`${CELL.code} hover:underline`}
          onClick={(event) => event.stopPropagation()}
        >
          {lot.lotNumber ?? "—"}
        </Link>
      ),
    },
    {
      key: "sku",
      header: C.sku,
      // A long SKU wraps after a hyphen only; origin and warehouse wrap too, so real values fit 1160px at 1440
      className: "min-w-28 whitespace-normal",
      cell: (lot) => <span className={`${CELL.sku} block max-w-44 break-words`}>{lot.sku}</span>,
    },
    {
      key: "origin",
      header: C.origin,
      className: "min-w-32 whitespace-normal",
      cell: (lot) => (
        <span className={CELL.text}>
          <CodeText>{originText(lot)}</CodeText>
        </span>
      ),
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
        <span className={CELL.date}>{lot.receivedAt ? formatDate(lot.receivedAt) : "—"}</span>
      ),
    },
    {
      key: "received",
      header: C.received,
      align: "right",
      cell: (lot) => (
        <span className={`${CELL.name} tabular-nums`}>{unitsText(lot.receivedQuantity)}</span>
      ),
    },
    {
      key: "onHand",
      header: C.onHand,
      align: "right",
      wrapHeader: true,
      cell: (lot) => <span className={`${CELL.name} tabular-nums`}>{unitsText(lot.onHand)}</span>,
    },
    {
      key: "held",
      header: C.held,
      align: "right",
      cell: (lot) => <span className={`${CELL.name} tabular-nums`}>{unitsText(lot.held)}</span>,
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
}: {
  visible: readonly LotColumn[];
  s: LotTraceFilterState;
  warehouses: HeaderFilterOption[];
}): ColumnDef<Lot>[] {
  return withHeaderFilters(
    lotColumns(s.params.warehouseId).filter((c) => visible.includes(c.key)),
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
