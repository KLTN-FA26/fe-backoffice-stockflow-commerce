"use client";

import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { formatDate } from "@/lib/format/date";
import { formatDecimal, formatNumber } from "@/lib/format/number";
import { formatPhone } from "@/lib/format/phone";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { ProfileFact, ProfileFrame, rowFillSpans } from "@/components/shared/ObjectPage";
import { CELL, nameCell } from "@/components/shared/column-helpers";

import { DASH, volumeText, weightText } from "./facts-format";
import { FactsLine } from "./FactsLine";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ReactNode } from "react";
import type { CostingFacts } from "../../types";

const F = COSTING_LABELS.facts;
const B = COSTING_LABELS.batch;
const SUB = "text-ink-tertiary block text-xs font-normal";

type Batch = CostingFacts["batches"][number];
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

const datesText = (facts: CostingFacts) => {
  const days = facts.deliveryDates.length > 0 ? facts.deliveryDates : [facts.requestedDeliveryDate];
  return days.flatMap((d) => (d ? [formatDate(d)] : [])).join(", ");
};

/** The frame's facts in reading order; one with no value is left out (the address fills the last row). */
function factsOf(facts: CostingFacts): [string, ReactNode][] {
  const { totals } = facts;
  const list: [string, ReactNode][] = [
    [
      F.customer,
      <>
        {facts.customer.name ?? DASH}
        <span className={SUB}>{facts.customer.code}</span>
      </>,
    ],
    [
      F.batches,
      <span key="batches" className="tabular-nums">
        {formatNumber(facts.batchCount)}
      </span>,
    ],
  ];
  const dates = datesText(facts);
  if (dates) list.push([F.dates, dates]);
  list.push([
    F.totals,
    <>
      {F.totalCartons(formatNumber(totals.cartons))}
      <span className={SUB}>
        {F.totalUnits(formatNumber(totals.units))} · {volumeText(totals.volumeM3)} ·{" "}
        {weightText(totals.weightKg)}
      </span>
    </>,
  ]);
  return list;
}

/**
 * "Thông số tính giá" (HOP-DONG-API §4.1), read only, laid out like the request page: the frame (customer, batches,
 * dates, totals, delivery address; the coordinator's and Sales' notes below), the batches, every active warehouse with
 * its address, then each line with every active warehouse able to print it. Facts, not a choice: nothing is marked; the
 * Accountant prices freight from these addresses outside the system. The copy is the header's "Sao chép thông số".
 */
export function CostingFactsPanel({ facts }: { facts: CostingFacts }) {
  const list = factsOf(facts);
  const spans = rowFillSpans(list.length);
  const notes = [
    facts.feasibilityNote ? `${F.feasibilityNote}: ${facts.feasibilityNote}` : null,
    facts.belowMoqNote ? `${F.belowMoqNote}: ${facts.belowMoqNote}` : null,
  ].filter((line): line is string => line !== null);
  const address = facts.deliveryAddress;
  return (
    <>
      <ProfileFrame
        label={F.title}
        footer={
          notes.length > 0 ? (
            <ul className="text-ink-secondary space-y-1 text-sm whitespace-pre-line">
              {notes.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : undefined
        }
      >
        {list.map(([label, value], index) => (
          <ProfileFact key={label} label={label} span={spans[index]}>
            {value}
          </ProfileFact>
        ))}
        {/* The address is long: its own full row, as on the request page. */}
        <ProfileFact label={F.delivery} span={4}>
          {address.label}
          <span className={SUB}>
            {address.recipientName} · {formatPhone(address.phone)}
          </span>
        </ProfileFact>
      </ProfileFrame>
      <DetailSection title={B.titleCount(facts.batches.length)} bare>
        <DataTable
          data={facts.batches}
          columns={BATCH_COLUMNS}
          rowKey={(b) => String(b.batchNo)}
          dense
        />
      </DetailSection>
      <DetailSection title={F.warehousesTitle(facts.warehouses.length)} bare>
        <DataTable data={facts.warehouses} columns={WAREHOUSE_COLUMNS} rowKey={(w) => w.id} dense />
      </DetailSection>
      {[...facts.lines]
        .sort((a, b) => a.lineNo - b.lineNo)
        .map((line) => (
          <FactsLine key={line.lineId} line={line} />
        ))}
    </>
  );
}
