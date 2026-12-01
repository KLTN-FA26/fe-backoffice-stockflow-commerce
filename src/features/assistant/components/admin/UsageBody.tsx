"use client";

import dynamic from "next/dynamic";
import { ChartColumn } from "lucide-react";

import { PAGE_SIZE } from "@/constants";
import { USAGE_LABELS } from "@/constants/labels-assistant-admin";

import { formatNumber } from "@/lib/format/number";

import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { EmptyState } from "@/components/shared/EmptyState";
import { RefetchBar } from "@/components/shared/RefetchBar";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { dailyUses, totalUses } from "../../selectors-admin";

import { USAGE_COPY } from "./admin-copy";
import { USAGE_COLUMNS, usageRowKey } from "./usage-columns";

import type { UsageState } from "./useUsageState";

const L = USAGE_LABELS;

// recharts nặng: nạp riêng, không vào bundle đầu của route (api-conventions §9)
const UsageChart = dynamic(() => import("./UsageChart"), {
  ssr: false,
  loading: () => (
    <div role="status" aria-label={L.chartLoading}>
      <Skeleton className="h-65 w-full" />
    </div>
  ),
});

/** Biểu đồ + bảng của thống kê, đủ trạng thái: tải (skeleton đúng hình), lỗi (403 riêng), rỗng hai loại. */
export function UsageBody({ s }: { s: UsageState }) {
  const { query } = s;
  if (query.isError)
    return (
      <LoadErrorState
        inline
        error={query.error}
        copy={USAGE_COPY}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending)
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={L.chartLoading}
        className="flex flex-col gap-3"
      >
        <Skeleton className="h-80 w-full rounded-(--section-radius)" />
        <Skeleton className="h-64 w-full rounded-(--section-radius)" />
      </div>
    );

  const noData = s.allRows.length === 0;
  const empty = noData ? (
    <EmptyState
      className={IN_TABLE_EMPTY_CLASS}
      icon={<ChartColumn className="size-8" />}
      title={L.emptyTitle}
      description={L.emptyDescription}
    />
  ) : (
    <EmptyState
      className={IN_TABLE_EMPTY_CLASS}
      icon={<ChartColumn className="size-8" />}
      title={L.noMatchTitle}
      description={L.noMatchDescription}
      action={
        <Button type="button" variant="outline" size="sm" onClick={s.clearFilters}>
          {L.clearFilters}
        </Button>
      }
    />
  );

  return (
    <div className="flex flex-col gap-3">
      <RefetchBar active={query.isFetching} label={L.chartLoading} />
      {s.rows.length > 0 && (
        <DetailPanel
          title={L.chartTitle}
          description={L.chartDescription(formatNumber(totalUses(s.rows)))}
        >
          <UsageChart days={dailyUses(s.rows, s.range)} />
        </DetailPanel>
      )}
      <DataTable
        stickyHeader
        columns={USAGE_COLUMNS}
        data={s.rows}
        rowKey={usageRowKey}
        caption={L.tableCaption}
        pageSize={PAGE_SIZE.md}
        emptyState={empty}
      />
    </div>
  );
}
