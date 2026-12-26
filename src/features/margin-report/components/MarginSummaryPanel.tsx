"use client";

import { cn } from "cn";

import { localizedServerErrorMessage } from "@/lib/api/error-message";
import { formatNumber } from "@/lib/format/number";
import { MoneyStat } from "@/components/shared/MoneyStat";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { MARGIN_REPORT_LABELS } from "@/constants/labels-margin-report";
import { onCostText } from "../selectors";

import { SummaryGroups } from "./SummaryGroups";

import type { UseQueryResult } from "@tanstack/react-query";
import type { MarginReportBasis } from "@/constants/quote-costing";
import type { MarginSummary } from "../types";
import type { MarginFilterState } from "./useMarginFilters";

const L = MARGIN_REPORT_LABELS;
const S = L.summary;
/** Orders carry one figure more, the plate sets the company pays for: each basis fills its own row. */
const COUNT: Record<MarginReportBasis, number> = { QUOTES: 4, ORDERS: 5 };
const COLUMNS: Record<MarginReportBasis, string> = {
  QUOTES: "xl:grid-cols-4",
  ORDERS: "xl:grid-cols-5",
};
const tiles = (basis: MarginReportBasis) =>
  cn("mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2", COLUMNS[basis]);

/**
 * Số tổng của bộ lọc (`GET /reports/margins/summary`, mọi dòng chứ không theo trang): doanh thu, giá vốn, biên (kèm %
 * trên vốn), số dòng; theo đơn có thêm chi phí khuôn công ty chịu. Các ô không bấm được: bảng ngay dưới là các dòng của chúng.
 * Rồi ba khối nhóm. Đang tải → khung chờ đúng hình; lỗi → câu BE + "Thử lại" (không bao giờ hiện 0 thay số không tải được).
 */
export function MarginSummaryPanel({
  query,
  s,
}: {
  query: UseQueryResult<MarginSummary, Error>;
  s: MarginFilterState;
}) {
  if (query.isPending)
    return (
      <div aria-busy="true">
        <div className={tiles(s.filter.basis)}>
          {Array.from({ length: COUNT[s.filter.basis] }, (_, i) => (
            <Skeleton key={i} className="h-[88px] w-full" />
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
      <section aria-label={S.title} className={tiles(summary.basis)}>
        <MoneyStat label={S.revenue} amount={total.revenue} />
        <MoneyStat label={S.cost} amount={total.cost} />
        <MoneyStat
          label={S.margin}
          amount={total.marginAmount}
          tone={total.marginAmount < 0 ? "danger" : "neutral"}
          extra={onCostText(total.marginOnCostPercent)}
        />
        {summary.basis === "ORDERS" && (
          // Theo đơn BE cộng các dòng PLATE; vắng = không có bộ khuôn nào công ty chịu trong kỳ
          <MoneyStat label={S.plateCost} amount={summary.plateCostBorneByCompany ?? 0} />
        )}
        <MoneyStat
          label={S.rows}
          value={formatNumber(total.rows)}
          // Only when it says something else than the count above it (rows of plate sets, prices taken back)
          extra={total.lines === total.rows ? undefined : S.lines(formatNumber(total.lines))}
        />
      </section>
      <SummaryGroups summary={summary} s={s} />
    </>
  );
}
