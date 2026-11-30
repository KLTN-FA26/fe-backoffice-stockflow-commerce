"use client";

import { Info } from "lucide-react";

import { formatNumber } from "@/lib/format/number";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { STOCK_SUMMARY_LABELS } from "../labels";
import { measureText, warehouseLabel } from "../selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { StockMeasure, StockSummaryRow } from "../types";

const C = STOCK_SUMMARY_LABELS.columns;
const NUM = "tabular-nums whitespace-nowrap";

/** Cái (dòng trên) và thùng (dòng dưới, trống khi không chia chẵn thùng). */
function MeasureCell({ measure }: { measure: StockMeasure }) {
  const text = measureText(measure);
  return (
    <span className={`flex flex-col items-end ${NUM}`}>
      <span>{text.units}</span>
      {text.cartons && <span className="text-ink-tertiary text-xs">{text.cartons}</span>}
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

/** Cột của báo cáo (§E9): kho, SKU, khách, cái/thùng, tồn đầu, tám cột biến động, tồn cuối. */
export const STOCK_SUMMARY_COLUMNS: ColumnDef<StockSummaryRow>[] = [
  {
    key: "warehouse",
    header: C.warehouse,
    cell: (row) => <span className="whitespace-nowrap">{warehouseLabel(row)}</span>,
  },
  {
    key: "sku",
    header: C.sku,
    cell: (row) => <span className="font-mono whitespace-nowrap">{row.sku}</span>,
  },
  {
    key: "owner",
    header: C.owner,
    cell: (row) => (
      <span className="flex flex-col">
        <span>{row.ownerName ?? STOCK_SUMMARY_LABELS.noOwner}</span>
        {row.ownerCode && (
          <span className="text-ink-tertiary font-mono text-xs">{row.ownerCode}</span>
        )}
      </span>
    ),
  },
  {
    key: "unitsPerCarton",
    header: C.unitsPerCarton,
    align: "right",
    cell: (row) => (
      <span className={NUM}>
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
    cell: (row) => <MeasureCell measure={row[key]} />,
  })),
];
