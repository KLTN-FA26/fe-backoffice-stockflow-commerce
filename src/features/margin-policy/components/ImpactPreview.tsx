"use client";

import { MARGIN_POLICY_LABELS as L } from "@/constants/labels-margin-policy";
import { MARGIN_POLICY_COLUMNS as C, MARGIN_POLICY_LIMITS as N } from "@/constants/margin-policy";
import { PRICE_ZONE_LABELS } from "@/constants/labels-quote-costing";
import { PRICE_ZONE_TONES } from "@/constants/quote-costing";

import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { DataTable } from "@/components/shared/DataTable";
import { Fact, FactGroup } from "@/components/shared/DetailPanel";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusTag } from "@/components/shared/StatusTag";

import { impactRows, impactTruncated, labelOf } from "../selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ImpactRow } from "../selectors";
import type { ImpactTier, MarginImpact } from "../types";

const money = (n: number) => formatMoney(n, "VND");
const moved = (before: number, after: number) =>
  before === after ? money(after) : `${money(before)} → ${money(after)}`;

function Zone({ zone }: { zone: ImpactTier["zoneBefore"] }) {
  const tone = zone === "UNKNOWN" ? "neutral" : PRICE_ZONE_TONES[zone];
  return <StatusTag tone={tone}>{labelOf(PRICE_ZONE_LABELS, zone)}</StatusTag>;
}

const COLUMNS: ColumnDef<ImpactRow>[] = [
  {
    key: C.quote,
    header: L.quote,
    cell: (r) => <span className="font-[family-name:var(--font-mono)]">{r.quoteNumber}</span>,
  },
  { key: C.customer, header: L.customer, cell: (r) => r.customerName ?? L.unknown },
  { key: C.sales, header: L.sales, cell: (r) => r.salesName ?? L.unknown },
  {
    key: C.sku,
    header: L.sku,
    cell: (r) => <span className="font-[family-name:var(--font-mono)]">{r.sku}</span>,
  },
  {
    key: C.cartons,
    header: L.cartons,
    align: "right",
    cell: (r) => <span className="tabular-nums">{formatNumber(r.cartons)}</span>,
  },
  {
    key: C.unitPrice,
    header: L.unitPrice,
    align: "right",
    cell: (r) => <span className="tabular-nums">{money(r.unitPrice)}</span>,
  },
  {
    key: C.zone,
    header: L.zone,
    cell: (r) => (
      <span className="inline-flex items-center gap-1">
        <Zone zone={r.zoneBefore} />→<Zone zone={r.zoneAfter} />
      </span>
    ),
  },
  {
    key: C.floor,
    header: L.floor,
    align: "right",
    cell: (r) => <span className="tabular-nums">{moved(r.floorBefore, r.floorAfter)}</span>,
  },
  {
    key: C.suggested,
    header: L.suggested,
    align: "right",
    cell: (r) => <span className="tabular-nums">{moved(r.suggestedBefore, r.suggestedAfter)}</span>,
  },
];

/** What the unsaved change would do to the DRAFT quotes not sent for review, as `POST .../impact` answers. */
export function ImpactPreview({ impact }: { impact: MarginImpact }) {
  const rows = impactRows(impact);
  return (
    <section aria-label={L.impact} className="space-y-3">
      <FactGroup title={L.impact} columns={4}>
        <Fact label={L.draftQuotes} mono>
          {formatNumber(impact.draftQuotes)}
        </Fact>
        <Fact label={L.newlyBelowFloor} mono>
          {formatNumber(impact.tiersNewlyBelowFloor)}
        </Fact>
        <Fact label={L.noLongerBelowFloor} mono>
          {formatNumber(impact.tiersNoLongerBelowFloor)}
        </Fact>
        <Fact label={L.newlyBelowSuggested} mono>
          {formatNumber(impact.tiersNewlyBelowSuggested)}
        </Fact>
      </FactGroup>
      {impactTruncated(impact, N.impactQuotesShown) && (
        <StatusTag>{L.firstQuotes(N.impactQuotesShown)}</StatusTag>
      )}
      <DataTable
        data={rows}
        columns={COLUMNS}
        rowKey={(r) => r.key}
        caption={L.impact}
        dense
        emptyState={
          <EmptyState
            title={L.noMove}
            className="rounded-none border-0 bg-transparent whitespace-normal"
          />
        }
      />
    </section>
  );
}
