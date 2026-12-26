"use client";

import { cn } from "cn";
import { ListFilter } from "lucide-react";

import { formatNumber } from "@/lib/format/number";

import { MARGIN_REPORT_LABELS } from "@/constants/labels-margin-report";
import { PRICE_ZONE_LABELS } from "@/constants/labels-quote-costing";
import { DetailPanel } from "@/components/shared/DetailPanel";

import { Money, Percent, ZoneTag } from "./parts";

import type { ReactNode } from "react";
import type { MarginFigures, MarginSummary } from "../types";
import type { MarginFilterState } from "./useMarginFilters";

const S = MARGIN_REPORT_LABELS.summary;
const F = MARGIN_REPORT_LABELS.filters;
/** Cả khối là một lưới, mỗi dòng dùng chung cột của lưới đó: tiêu đề luôn đứng trên số của nó. */
const GRID = "grid grid-cols-[minmax(0,1fr)_auto_auto_4.5rem] gap-x-3";
const ROW = "col-span-full grid grid-cols-subgrid items-center px-1.5";

interface Group {
  key: string;
  name: string;
  /** What stands in the first cell when the name alone does not do. */
  label?: ReactNode;
  figures: MarginFigures;
  /** Absent for "Chưa gán Sale" / "Chưa có loại": the server has no filter for them. */
  filter?: { active: boolean; toggle: () => void } | undefined;
}

/** Nhãn · doanh thu · biên · % trên vốn. Money cells never wrap or shrink: the label column gives way (truncates) first. */
function Cells({ group }: { group: Group }) {
  return (
    <>
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="text-ink-primary min-w-0 truncate">{group.label ?? group.name}</span>
        {group.filter && (
          <ListFilter
            aria-hidden
            className={cn(
              "shrink-0 transition-opacity",
              group.filter.active
                ? "text-dot-info size-3.5"
                : "text-ink-tertiary size-3.5 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
            )}
          />
        )}
      </span>
      <span className="text-right whitespace-nowrap">
        <Money amount={group.figures.revenue} />
      </span>
      <span className="text-right whitespace-nowrap">
        <Money amount={group.figures.marginAmount} />
      </span>
      <span className="text-right">
        <Percent value={group.figures.marginOnCostPercent} />
      </span>
    </>
  );
}

/** Một khối nhóm. Bấm một dòng → lọc cả báo cáo theo dòng đó (cùng bộ lọc ở trên, trên URL); bấm lại → bỏ. */
function GroupBlock({
  title,
  by,
  groups,
  className,
}: {
  title: string;
  /** What the rows are, over the first column. */
  by: string;
  groups: readonly Group[];
  className?: string | undefined;
}) {
  return (
    <DetailPanel title={title} className={className}>
      {groups.length === 0 ? (
        <p className="text-ink-secondary text-sm">{S.empty}</p>
      ) : (
        <ul className={`${GRID} divide-y divide-(--table-line) text-[0.8125rem]`}>
          <li className={`${ROW} text-ink-tertiary pb-1.5 text-xs`} aria-hidden>
            <span>{by}</span>
            <span className="text-right">{S.revenue}</span>
            <span className="text-right">{S.margin}</span>
            <span className="text-right">{S.marginOnCost}</span>
          </li>
          {groups.map((group) => (
            <li key={group.key} className="col-span-full grid grid-cols-subgrid">
              {group.filter ? (
                <button
                  type="button"
                  aria-pressed={group.filter.active}
                  title={(group.filter.active ? S.unfilter : S.filterBy)(group.name)}
                  onClick={group.filter.toggle}
                  className={cn(
                    ROW,
                    "group hover:bg-bg-subtle py-2 text-left transition-colors",
                    group.filter.active && "bg-bg-muted",
                  )}
                >
                  <Cells group={group} />
                </button>
              ) : (
                <div className={cn(ROW, "py-2")}>
                  <Cells group={group} />
                </div>
              )}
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
function zoneGroups(summary: MarginSummary, s: MarginFilterState): Group[] {
  return summary.byZone.map(({ zone, figures }) => {
    const tiers = summary.tiersByZone.find((t) => t.zone === zone)?.tiers;
    const active = s.filter.zone === zone;
    return {
      key: zone,
      name: PRICE_ZONE_LABELS[zone],
      // The count drops under the tag where both do not fit on one line
      label: (
        <span className="flex flex-wrap items-center gap-x-2">
          <ZoneTag zone={zone} />
          {tiers !== undefined && (
            <span className="text-ink-tertiary text-xs tabular-nums">
              {S.breaks(formatNumber(tiers))}
            </span>
          )}
        </span>
      ),
      figures,
      filter: { active, toggle: () => s.setZone(active ? null : zone) },
    };
  });
}

/** Nhóm theo một id của BE; nhóm không có id (chưa gán) thì chỉ để xem. */
function idGroup(
  id: string | null | undefined,
  names: { known: string | null | undefined; none: string },
  index: number,
  figures: MarginFigures,
  current: string | undefined,
  apply: (id: string | null) => void,
): Group {
  if (!id) return { key: `none-${index}`, name: names.none, figures };
  const active = current === id;
  return {
    key: id,
    name: names.known ?? MARGIN_REPORT_LABELS.none,
    figures,
    filter: { active, toggle: () => apply(active ? null : id) },
  };
}

/** Ba khối nhóm của số tổng: theo vùng giá, theo Sale, theo loại in (BE xếp doanh thu giảm dần). */
export function SummaryGroups({ summary, s }: { summary: MarginSummary; s: MarginFilterState }) {
  const sales = summary.bySales.map((g, i) =>
    idGroup(
      g.salesUserId,
      { known: g.salesName, none: S.noSales },
      i,
      g.figures,
      s.filter.salesUserId,
      s.setSalesUserId,
    ),
  );
  const types = summary.byProductType.map((g, i) =>
    idGroup(
      g.printProductTypeId,
      { known: g.productTypeName, none: S.noType },
      i,
      g.figures,
      s.filter.printProductTypeId,
      s.setPrintProductTypeId,
    ),
  );
  return (
    // As many side by side as hold their four columns whole: measured on the page, not the window, since the menu can be
    // folded away. With two, the third lies across under them.
    <div className="@container mb-3">
      <div className="grid grid-cols-1 gap-3 @min-[60rem]:grid-cols-2 @min-[96rem]:grid-cols-3">
        <GroupBlock title={S.byZone} by={F.zone} groups={zoneGroups(summary, s)} />
        <GroupBlock title={S.bySales} by={F.sales} groups={sales} />
        <GroupBlock
          title={S.byType}
          by={F.type}
          groups={types}
          className="@min-[60rem]:col-span-2 @min-[96rem]:col-span-1"
        />
      </div>
    </div>
  );
}
