"use client";

import { formatNumber } from "@/lib/format/number";

import { MARGIN_REPORT_LABELS } from "@/constants/labels-margin-report";
import { DetailPanel } from "@/components/shared/DetailPanel";

import { Money, Percent, ZoneTag } from "./parts";

import type { ReactNode } from "react";
import type { MarginFigures, MarginSummary } from "../types";

const S = MARGIN_REPORT_LABELS.summary;
/** Cả khối là một lưới, mỗi dòng dùng chung cột của lưới đó: tiêu đề luôn đứng trên số của nó. */
const GRID = "grid grid-cols-[minmax(0,1fr)_auto_auto_4.5rem] gap-x-3";
const ROW = "col-span-full grid grid-cols-subgrid items-center px-1.5";

interface Group {
  key: string;
  label: ReactNode;
  figures: MarginFigures;
}

/** Một khối nhóm (mẫu khối "Top khách" của màn tài chính): nhãn · doanh thu · biên · % trên vốn. */
function GroupBlock({ title, groups }: { title: string; groups: readonly Group[] }) {
  return (
    <DetailPanel title={title}>
      {groups.length === 0 ? (
        <p className="text-ink-secondary text-sm">{S.empty}</p>
      ) : (
        <ul className={`${GRID} divide-y divide-(--table-line) text-[0.8125rem]`}>
          <li className={`${ROW} text-ink-tertiary pb-1.5 text-xs`} aria-hidden>
            <span>{S.group}</span>
            <span className="text-right">{S.revenue}</span>
            <span className="text-right">{S.margin}</span>
            <span className="text-right">{S.marginOnCost}</span>
          </li>
          {groups.map((group) => (
            // Money cells never wrap or shrink: the label column gives way (truncates) first.
            <li key={group.key} className={`${ROW} py-2`}>
              <span className="text-ink-primary min-w-0 truncate">{group.label}</span>
              <span className="text-right whitespace-nowrap">
                <Money amount={group.figures.revenue} />
              </span>
              <span className="text-right whitespace-nowrap">
                <Money amount={group.figures.marginAmount} />
              </span>
              <span className="text-right">
                <Percent value={group.figures.marginOnCostPercent} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </DetailPanel>
  );
}

/**
 * Vùng giá kèm số giá rơi vào vùng (`tiersByZone.tiers`): một giá mỗi dòng hàng từ 18/12/2026, nên là số dòng; báo giá cũ
 * nhiều mức thì mỗi mức một giá.
 */
function zoneGroups(summary: MarginSummary): Group[] {
  return summary.byZone.map(({ zone, figures }) => {
    const tiers = summary.tiersByZone.find((t) => t.zone === zone)?.tiers;
    return {
      key: zone,
      label: (
        <span className="flex items-center gap-2">
          <ZoneTag zone={zone} />
          {tiers !== undefined && (
            <span className="text-ink-tertiary text-xs tabular-nums">
              {S.breaks(formatNumber(tiers))}
            </span>
          )}
        </span>
      ),
      figures,
    };
  });
}

/** Ba khối nhóm của số tổng: theo vùng giá, theo Sale, theo loại in (BE xếp doanh thu giảm dần). */
export function SummaryGroups({ summary }: { summary: MarginSummary }) {
  const sales = summary.bySales.map((g, i) => ({
    key: g.salesUserId ?? `none-${i}`,
    label: g.salesUserId ? (g.salesName ?? MARGIN_REPORT_LABELS.none) : S.noSales,
    figures: g.figures,
  }));
  const types = summary.byProductType.map((g, i) => ({
    key: g.printProductTypeId ?? `none-${i}`,
    label: g.printProductTypeId ? (g.productTypeName ?? MARGIN_REPORT_LABELS.none) : S.noType,
    figures: g.figures,
  }));
  return (
    // Three side by side only where each block holds its four columns (2xl); two from xl; one below - never overlapping.
    <div className="mb-3 grid grid-cols-1 gap-2 xl:grid-cols-2 2xl:grid-cols-3">
      <GroupBlock title={S.byZone} groups={zoneGroups(summary)} />
      <GroupBlock title={S.bySales} groups={sales} />
      <GroupBlock title={S.byType} groups={types} />
    </div>
  );
}
