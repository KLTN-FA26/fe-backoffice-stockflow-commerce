"use client";

import { Info } from "lucide-react";

import { formatNumber } from "@/lib/format/number";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { CELL } from "@/components/shared/column-helpers";

import { STOCK_SUMMARY_LABELS } from "../labels";
import { measureText, warehouseLabel } from "../selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { StockMeasure, StockSummaryRow } from "../types";

const C = STOCK_SUMMARY_LABELS.columns;

/** Cái (dòng trên) và thùng (dòng dưới, trống khi không chia chẵn thùng); không có gì thì một số 0 mờ. */
function MeasureCell({ measure }: { measure: StockMeasure }) {
  const text = measureText(measure);
  if (measure.units === 0)
    return <span className={`${CELL.empty} tabular-nums`}>{text.units}</span>;
  return (
    <span className={`flex flex-col items-end whitespace-nowrap ${CELL.number}`}>
      <span>{text.units}</span>
      {text.cartons && <span className={`${CELL.sub} font-sans font-normal`}>{text.cartons}</span>}
    </span>
  );
}

/** `cartonNote` của BE (vì sao số thùng để trống) — icon có tooltip; bấm không mở ngăn chi tiết của dòng. */
function CartonNote({ note }: { note: string }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={note}
            onClick={(event) => event.stopPropagation()}
            className="hover:text-ink-primary ml-1 rounded-[var(--r-sm)] p-0.5 align-middle"
          >
            <Info className="text-dot-info size-3.5" aria-hidden="true" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-72">{note}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

const MEASURES = [
  "opening",
  "received",
  "returned",
  "putBack",
  "picked",
  "adjustedIn",
  "adjustedOut",
  "otherIn",
  "otherOut",
  "closing",
] as const;

/**
 * Cột của báo cáo (§E9): SKU · kho, khách, cái/thùng, tồn đầu, tám cột biến động, tồn cuối. Fits 1160px at 1440: the SKU
 * carries its warehouse under it and wraps after a hyphen only, the customer wraps, the figures drop the "cái" their
 * header now names and the headers take two lines. A much larger figure still widens its own column: the table then
 * scrolls inside its frame with the SKU pinned left, never the page.
 */
export const STOCK_SUMMARY_COLUMNS: ColumnDef<StockSummaryRow>[] = [
  {
    key: "sku",
    header: C.sku,
    sticky: "left",
    className: "min-w-32 whitespace-normal",
    cell: (row) => (
      <span className="flex max-w-40 flex-col gap-0.5">
        <span className={`${CELL.sku} break-words`}>{row.sku}</span>
        <span className={CELL.sub}>{warehouseLabel(row)}</span>
      </span>
    ),
  },
  {
    key: "owner",
    header: C.owner,
    className: "min-w-28 whitespace-normal",
    cell: (row) => (
      <span className="flex max-w-36 flex-col">
        <span className={CELL.name}>{row.ownerName ?? STOCK_SUMMARY_LABELS.noOwner}</span>
        {row.ownerCode && <span className={CELL.sub}>{row.ownerCode}</span>}
      </span>
    ),
  },
  {
    key: "unitsPerCarton",
    header: C.unitsPerCarton,
    align: "right",
    wrapHeader: true,
    cell: (row) => (
      <span className={`${CELL.number} whitespace-nowrap`}>
        {row.unitsPerCarton == null ? "—" : formatNumber(row.unitsPerCarton)}
        {row.cartonNote !== "NONE" && (
          <CartonNote note={STOCK_SUMMARY_LABELS.cartonNote[row.cartonNote]} />
        )}
      </span>
    ),
  },
  ...MEASURES.map((key): ColumnDef<StockSummaryRow> => ({
    key,
    header: C[key],
    align: "right",
    wrapHeader: true,
    cell: (row) => <MeasureCell measure={row[key]} />,
  })),
];
