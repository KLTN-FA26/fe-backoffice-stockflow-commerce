"use client";

import Link from "next/link";
import { Hourglass, RotateCw } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { PRICING_WAITS_LABELS as L } from "@/constants/labels-sales-work-home";

import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { pricingWaitColumns } from "./pricing-waits-columns";

import type { UseQueryResult } from "@tanstack/react-query";
import type { SalesWorkHome } from "../../types";

const TITLE_ID = "work-pricing-waits";
const IN_TABLE_EMPTY = "rounded-none border-0 bg-transparent py-8 whitespace-normal";

/**
 * Yêu cầu xin giá của khách Sale phụ trách đang chờ bên trong (Điều phối chọn kho và xưởng, Kế toán nhập giá vốn), hạn
 * gần nhất trước, tối đa 50 (HOP-DONG-API-A §3). Bảng tự có khung — không bọc thêm thẻ (backoffice-erp-ui B14); số
 * yêu cầu là link và "⋯" có "Xem chi tiết" — cùng trang yêu cầu.
 */
export function PricingWaitsBlock({ query }: { query: UseQueryResult<SalesWorkHome> }) {
  const data = query.data;
  return (
    <section aria-labelledby={TITLE_ID} className="mt-3">
      <div className="mb-2 flex items-center gap-2.5 px-1">
        <Hourglass className="text-ink-secondary size-4 shrink-0" aria-hidden />
        <h3 id={TITLE_ID} className="text-ink-primary text-sm font-semibold">
          {L.title}
        </h3>
        {data && data.pricingRequestCount > 0 && (
          <span className="bg-dot-info/10 text-accent-text rounded-full px-2 py-0.5 font-mono text-xs font-semibold tabular-nums">
            <span aria-hidden>{data.pricingRequestCount}</span>
            <span className="sr-only">{L.count(data.pricingRequestCount)}</span>
          </span>
        )}
        {data?.pricingRequestsTruncated && (
          <span className="text-ink-tertiary text-xs tabular-nums" title={L.truncatedTitle}>
            {L.truncated(data.pricingRequests.length, data.pricingRequestCount)}
          </span>
        )}
        <Link
          href={`${ADMIN_ROUTES.pricingRequests.list}?responsibleToMe=true`}
          aria-label={L.openAllAria}
          className="text-accent-text ml-auto text-[0.8125rem] font-medium hover:underline"
        >
          {L.openAll}
        </Link>
      </div>
      {query.isError ? (
        <div
          role="alert"
          className="text-ink-secondary flex items-center gap-2 px-1 text-[0.8125rem]"
        >
          {L.error}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2"
            onClick={() => void query.refetch()}
          >
            <RotateCw className="size-3.5" aria-hidden />
            {L.retry}
          </Button>
        </div>
      ) : !data ? (
        <Skeleton className="h-28 rounded-[var(--card-radius)]" aria-busy="true" />
      ) : (
        <DataTable
          data={data.pricingRequests}
          columns={pricingWaitColumns(data.asOf)}
          rowKey={(row) => row.pricingRequestId}
          flagRow={(row) => row.overdue}
          dense
          emptyState={
            <EmptyState
              className={IN_TABLE_EMPTY}
              icon={<Hourglass className="size-8" />}
              title={L.empty}
              description={L.emptyHint}
            />
          }
        />
      )}
    </section>
  );
}
