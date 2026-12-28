"use client";

import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { formatDate } from "@/lib/format/date";
import { formatDecimal, formatNumber } from "@/lib/format/number";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { Notice } from "@/components/shared/Notice";
import { CELL, nameCell } from "@/components/shared/column-helpers";

import { warehousesPrintingAll } from "../../selectors";
import { DASH } from "./facts-format";
import { FactsLine } from "./FactsLine";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CostingFacts } from "../../types";

const F = COSTING_LABELS.facts;
const B = COSTING_LABELS.batch;

type Batch = CostingFacts["batches"][number] & { date?: string };
type Warehouse = CostingFacts["warehouses"][number];

const decimal = (value: number | null | undefined, digits: number) =>
  value == null ? DASH : formatDecimal(value, digits);
const right = (key: string, header: string, text: (b: Batch) => string): ColumnDef<Batch> => ({
  key,
  header,
  align: "right",
  cell: (b) => <span className={CELL.number}>{text(b)}</span>,
});
const BATCH_COLUMNS: ColumnDef<Batch>[] = [
  { key: "no", header: B.no, cell: (b) => <span className={CELL.name}>{B.label(b.batchNo)}</span> },
  {
    key: "date",
    header: B.date,
    cell: (b) => <span className={CELL.date}>{b.date ? formatDate(b.date) : DASH}</span>,
  },
  right("cartons", B.cartons, (b) => formatNumber(b.cartons)),
  right("volume", B.volume, (b) => decimal(b.volumeM3, 3)),
  right("weight", B.weight, (b) => decimal(b.weightKg, 2)),
];
const WAREHOUSE_COLUMNS: ColumnDef<Warehouse>[] = [
  nameCell<Warehouse>("name", F.warehouse, (w) => w.name),
  // A code that opens nothing: secondary mono, not the accent a link has.
  {
    key: "code",
    header: F.code,
    cell: (w) => <span className={CELL.ref}>{w.code}</span>,
  },
  {
    key: "address",
    header: F.address,
    cell: (w) => (
      <span title={w.address ?? undefined} className={`${CELL.text} line-clamp-1 max-w-96`}>
        {w.address ?? DASH}
      </span>
    ),
  },
];

/**
 * The rest of "Thông số tính giá" (HOP-DONG-API §4.1): the batches when there are several, the warehouses with their
 * addresses, then each line. `facts.warehouses` names every active warehouse, but the whole order is printed and shipped
 * by one (ADR-0023), so only those printing every line are listed, as the coordinator confirmed them: the Accountant
 * prices freight from these addresses outside the system, and one that cannot print the order would mislead.
 */
export function CostingFactsDetail({ facts }: { facts: CostingFacts }) {
  const batches: Batch[] = facts.batches.map((batch, index) => ({
    ...batch,
    date: facts.deliveryDates[index],
  }));
  const warehouses = warehousesPrintingAll(facts.lines);
  return (
    <>
      {batches.length > 1 && (
        <DetailSection title={B.titleCount(batches.length)} bare>
          <DataTable
            data={batches}
            columns={BATCH_COLUMNS.filter(
              (column) => column.key !== "date" || batches.some((b) => b.date),
            )}
            rowKey={(b) => String(b.batchNo)}
            dense
          />
        </DetailSection>
      )}
      <DetailSection title={F.warehousesTitle(warehouses.length)} bare>
        {warehouses.length > 0 ? (
          <DataTable data={warehouses} columns={WAREHOUSE_COLUMNS} rowKey={(w) => w.id} dense />
        ) : (
          <Notice tone="warning">{F.nonePrintsAll}</Notice>
        )}
      </DetailSection>
      {[...facts.lines]
        .sort((a, b) => a.lineNo - b.lineNo)
        .map((line) => (
          <FactsLine key={line.lineId} line={line} />
        ))}
    </>
  );
}
