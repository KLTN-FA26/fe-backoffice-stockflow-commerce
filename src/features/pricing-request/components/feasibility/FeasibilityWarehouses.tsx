"use client";

import { PRICING_FEASIBILITY_LABELS as F } from "@/constants/labels-pricing-request-form";

import { warehousesPrintingAll } from "@/features/cost-sheet";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { Notice } from "@/components/shared/Notice";
import { CELL, textCell } from "@/components/shared/column-helpers";

import type { CostingFacts } from "@/features/cost-sheet";
import type { ColumnDef } from "@/components/shared/DataTable";

type Line = CostingFacts["lines"][number];

// Fixed widths (`fixedLayout`): the warehouses take what SKU and method leave, one warehouse per line, so a long name
// wraps inside the column instead of being clipped by it.
const COLUMNS: ColumnDef<Line>[] = [
  {
    key: "sku",
    header: F.col.sku,
    headerClassName: "w-56",
    cell: (line) => (
      <span title={line.sku} className={`${CELL.sku} block truncate`}>
        {line.sku}
      </span>
    ),
  },
  {
    ...textCell<Line>("method", F.col.method, (line) => line.printMethodName ?? ""),
    headerClassName: "w-48",
    className: "whitespace-normal",
  },
  {
    key: "warehouses",
    header: F.col.warehouses,
    className: "whitespace-normal",
    cell: (line) => {
      if (line.warehouses.length === 0)
        return <span className="text-danger text-sm">{F.noWarehouse}</span>;
      return (
        <ul className={CELL.text}>
          {line.warehouses.map((warehouse) => (
            <li key={warehouse.id} className="break-words">
              {warehouse.name}
            </li>
          ))}
        </ul>
      );
    },
  },
];

/**
 * Which warehouse can print each line (HOP-DONG-API §4.1 `lines[].warehouses`): fixed facts, none marked — what the
 * coordinator reads before confirming. One warehouse prints and ships a whole order (ADR-0023), so the warehouses that
 * print every line are named under the table; with none the confirmation is refused (409 PRICING_REQUEST_NO_WAREHOUSE).
 */
export function FeasibilityWarehouses({ lines }: { lines: readonly Line[] }) {
  const sorted = [...lines].sort((a, b) => a.lineNo - b.lineNo);
  const printingAll = warehousesPrintingAll(lines);
  return (
    <DetailSection title={`${F.warehousesTitle} (${sorted.length})`} bare>
      <DataTable data={sorted} columns={COLUMNS} rowKey={(line) => line.lineId} dense fixedLayout />
      {printingAll.length > 0 ? (
        <p className="text-ink-secondary mt-2 text-sm">
          {F.printsAll}:{" "}
          <span className="text-ink-primary font-medium">
            {printingAll.map((warehouse) => warehouse.name).join(", ")}
          </span>
        </p>
      ) : (
        <Notice tone="warning" className="mt-2">
          {F.nonePrintsAll}
        </Notice>
      )}
    </DetailSection>
  );
}
