"use client";

import { Banknote, Hammer, Layers, Receipt, TrendingUp } from "lucide-react";

import { localizedServerErrorMessage } from "@/lib/api/error-message";
import { formatMoney, formatMoneyShort, hasShortForm } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatTile } from "@/components/shared/StatTile";
import { Button } from "@/components/ui/button";

import { MARGIN_REPORT_LABELS } from "@/constants/labels-margin-report";
import { percentText } from "../selectors";

import { SummaryGroups } from "./SummaryGroups";

import type { UseQueryResult } from "@tanstack/react-query";
import type { MarginSummary } from "../types";

const L = MARGIN_REPORT_LABELS;
const S = L.summary;
const TILES = "mb-3 grid grid-cols-2 gap-2 lg:grid-cols-5";

/**
 * A money tile in the repo's big-figure way (finance overview's `MoneyStat`): "159,6 triệu" on the tile, the full figure
 * beneath when the short one is shorter - a full figure in a fifth of the row was clipped.
 */
function moneyTile(amount: number) {
  return {
    value: formatMoneyShort(amount),
    ...(hasShortForm(amount) ? { subtitle: formatMoney(amount, "VND") } : {}),
  };
}

/** Ô "Biên": số tiền, dòng dưới là % trên vốn — âm thì đỏ, mũi tên xuống (cách `StatTile` hiện số giảm). */
function marginDelta(percent: number | null | undefined) {
  if (percent == null) return {};
  return {
    delta: S.onCost(percentText(Math.abs(percent)), percent < 0),
    deltaDirection: percent < 0 ? ("down" as const) : ("up" as const),
  };
}

/**
 * Số tổng của bộ lọc (`GET /reports/margins/summary`, mọi dòng chứ không theo trang): doanh thu, giá vốn, biên (kèm %
 * trên vốn), số dòng; theo đơn có thêm chi phí khuôn công ty chịu. Rồi ba khối nhóm. Đang tải → khung chờ đúng hình; lỗi →
 * câu BE + "Thử lại" (không bao giờ hiện 0 thay số không tải được).
 */
export function MarginSummaryPanel({ query }: { query: UseQueryResult<MarginSummary, Error> }) {
  if (query.isPending)
    return (
      <div aria-busy="true">
        <div className={TILES}>
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-[92px] w-full" />
          ))}
        </div>
        <Skeleton className="mb-3 h-[160px] w-full" />
      </div>
    );
  if (query.isError)
    return (
      <div role="alert" className="text-danger mb-3 flex flex-wrap items-center gap-2 text-sm">
        {localizedServerErrorMessage(query.error, {}, S.loadError)}
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto p-0"
          onClick={() => void query.refetch()}
        >
          {L.retry}
        </Button>
      </div>
    );
  const summary = query.data;
  const { total } = summary;
  return (
    <>
      <div className={TILES}>
        <StatTile label={S.revenue} {...moneyTile(total.revenue)} icon={Receipt} mono />
        <StatTile label={S.cost} {...moneyTile(total.cost)} icon={Banknote} mono />
        <StatTile
          label={S.margin}
          {...moneyTile(total.marginAmount)}
          icon={TrendingUp}
          mono
          {...marginDelta(total.marginOnCostPercent)}
        />
        <StatTile
          label={S.rows}
          value={formatNumber(total.rows)}
          subtitle={S.lines(formatNumber(total.lines))}
          icon={Layers}
        />
        {summary.basis === "ORDERS" && (
          <StatTile
            label={S.plateCost}
            // Theo đơn BE cộng các dòng PLATE; vắng = không có bộ khuôn nào công ty chịu trong kỳ
            {...moneyTile(summary.plateCostBorneByCompany ?? 0)}
            icon={Hammer}
            mono
          />
        )}
      </div>
      <SummaryGroups summary={summary} />
    </>
  );
}
