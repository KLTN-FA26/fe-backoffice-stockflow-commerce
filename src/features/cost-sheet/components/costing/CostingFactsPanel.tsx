"use client";

import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel, Fact, FactGroup } from "@/components/shared/DetailPanel";

import { CopyFactsButton } from "./CopyFactsButton";
import { DASH, volumeText, weightText } from "./facts-format";
import { FactsLine } from "./FactsLine";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CostingFacts } from "../../types";

const F = COSTING_LABELS.facts;
const B = COSTING_LABELS.batch;
const ADDRESS = "text-ink-tertiary block text-xs font-normal";

type Batch = CostingFacts["batches"][number];
const BATCH_COLUMNS: ColumnDef<Batch>[] = [
  { key: "no", header: B.no, cell: (b) => <span>{B.label(b.batchNo)}</span> },
  {
    key: "cartons",
    header: B.cartons,
    align: "right",
    cell: (b) => <span className="tabular-nums">{formatNumber(b.cartons)}</span>,
  },
  { key: "volume", header: B.volume, align: "right", cell: (b) => volumeText(b.volumeM3) },
  { key: "weight", header: B.weight, align: "right", cell: (b) => weightText(b.weightKg) },
];

const datesText = (facts: CostingFacts) => {
  const days = facts.deliveryDates.length > 0 ? facts.deliveryDates : [facts.requestedDeliveryDate];
  return days.flatMap((d) => (d ? [formatDate(d)] : [])).join(", ") || DASH;
};

/**
 * "Thông số tính giá" (HOP-DONG-API §4.1), read only: what the Accountant prices from - the delivery, the batches, the
 * locked warehouse and producers with their addresses (freight is worked out outside the system), each line's print and
 * cartons - and "Sao chép thông số", the same as plain text.
 */
export function CostingFactsPanel({ facts }: { facts: CostingFacts }) {
  const { totals } = facts;
  return (
    <DetailPanel title={F.title} actions={<CopyFactsButton text={facts.copyText} />}>
      <div className="space-y-4">
        <FactGroup title={F.general}>
          <Fact label={F.customer}>
            {facts.customer.name}
            <span className={ADDRESS}>{facts.customer.code}</span>
          </Fact>
          <Fact label={F.delivery} wide>
            {facts.deliveryAddress.label}
            <span className={ADDRESS}>
              {facts.deliveryAddress.recipientName} · {facts.deliveryAddress.phone}
            </span>
          </Fact>
          <Fact label={F.batches}>{formatNumber(facts.batchCount)}</Fact>
          <Fact label={F.dates}>{datesText(facts)}</Fact>
          <Fact label={F.totals}>
            {F.totalCartons(formatNumber(totals.cartons))}
            <span className={ADDRESS}>
              {F.totalUnits(formatNumber(totals.units))} · {volumeText(totals.volumeM3)} ·{" "}
              {weightText(totals.weightKg)}
            </span>
          </Fact>
          <Fact label={F.warehouse}>
            {facts.warehouse.name}
            <span className={ADDRESS}>{facts.warehouse.address ?? DASH}</span>
          </Fact>
          <Fact label={F.producers} wide>
            {facts.producers.map((p) => (
              <span key={p.id} className="block">
                {p.name}
                <span className={ADDRESS}>{p.address ?? DASH}</span>
              </span>
            ))}
          </Fact>
          <Fact label={F.productionNote} wide>
            <span className="whitespace-pre-line">{facts.productionNote ?? DASH}</span>
          </Fact>
          {facts.belowMoqNote && (
            <Fact label={F.belowMoqNote} wide>
              <span className="whitespace-pre-line">{facts.belowMoqNote}</span>
            </Fact>
          )}
        </FactGroup>
        <DataTable
          data={facts.batches}
          columns={BATCH_COLUMNS}
          rowKey={(b) => String(b.batchNo)}
          caption={B.title}
        />
        {[...facts.lines]
          .sort((a, b) => a.lineNo - b.lineNo)
          .map((line) => (
            <FactsLine key={line.lineId} line={line} />
          ))}
      </div>
    </DetailPanel>
  );
}
