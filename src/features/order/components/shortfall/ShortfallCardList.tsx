"use client";

import { PackageMinus } from "lucide-react";
import { useRouter } from "next/navigation";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import {
  ADMIN_ROUTES,
  ORDER_PERMISSIONS,
  PAGE_SIZE,
  SHORTFALL_LABELS,
  SHORTFALL_LIMITS,
  SHORTFALL_WORK_STATUSES,
} from "@/constants";
import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-nav";
import { useCan } from "@/lib/auth";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { textIncludes } from "@/lib/text-match";

import { ResponsibleToMeSwitch } from "@/components/backoffice/ResponsibleToMeSwitch";
import { useResponsibleToMeFilter } from "@/components/backoffice/work-profiles";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";
import { RefetchBar } from "@/components/shared/RefetchBar";

import { useShortfallCards } from "../../shortfall-card-queries";
import { FilteredEmpty } from "../FilteredEmpty";
import { OrderLoadError } from "../OrderLoadError";
import { OrderPermissionGate } from "../OrderPermissionGate";
import { OrderTableSkeleton } from "../OrderSkeletons";

import { buildShortfallColumns } from "./shortfall-columns";

import type { ShortfallWork } from "./shortfall-columns";

const L = SHORTFALL_LABELS.list;
const ROUTE_SEGMENT = ADMIN_ROUTES.orders.shortfallCards.split("/").at(-1);
const TAB_IDS = "shortfall-cards";

/**
 * "Thẻ giao thiếu" chờ Sale (P7, docs 17 §4.16 bước 72–73; GT-43, hợp đồng API P8 §L1; BE `GET /orders/shortfall-cards
 * ?status&responsibleToMe`): hai tab `SENT` (chờ chọn hướng) / `ANSWERED` (bớt chọn sẵn, chờ thực hiện); mặc định
 * `ANSWERED`. Danh sách chỉ dẫn sang khối thẻ của chi tiết đơn — chọn / thực hiện ở đó.
 */
export function ShortfallCardList() {
  useBreadcrumbLabel(ROUTE_SEGMENT, L.title);
  return (
    <OrderPermissionGate permissions={[ORDER_PERMISSIONS.read]} variant="list">
      <ShortfallCardListContent />
    </OrderPermissionGate>
  );
}

function ShortfallCardListContent() {
  const router = useRouter();
  const canOpenOrder = useCan(ORDER_PERMISSIONS.viewPage);
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [status, setStatus] = useQueryState(
    "status",
    parseAsStringLiteral(SHORTFALL_WORK_STATUSES).withDefault("ANSWERED"),
  );
  // Như mọi danh sách: mở ra thấy tất cả khách, "Khách của tôi" do người xem bật
  const responsible = useResponsibleToMeFilter({ defaultForSales: false });
  const scope = { responsibleToMe: responsible.value === true };
  const ready = responsible.value !== undefined;
  // Cả hai hàng việc đều tải: mỗi tab nói luôn còn bao nhiêu thẻ, không phải mở từng tab để biết
  const queries = {
    SENT: useShortfallCards({ status: "SENT", ...scope }, ready),
    ANSWERED: useShortfallCards({ status: "ANSWERED", ...scope }, ready),
  };
  const query = queries[status];
  const all = query.data ?? [];
  const clearFilters = () => {
    void setQ(null);
    responsible.reset();
  };
  const rows = q.trim()
    ? all.filter((row) =>
        [row.orderNumber, row.code, row.shipmentCode].some((value) => textIncludes(value, q)),
      )
    : all;
  // Đủ `listLimit` thẻ thì có thể còn nữa: không ghi số để khỏi nói thiếu
  const countOf = (work: ShortfallWork) => {
    const count = queries[work].data?.length;
    return count !== undefined && count < SHORTFALL_LIMITS.listLimit ? count : undefined;
  };
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.title}</h1>
      <ListToolbar
        controlsIn="summary"
        search={q}
        onSearchChange={(next) => void setQ(next || null)}
        searchPlaceholder={L.search}
        tools={
          <>
            <PageTabs
              inline
              idPrefix={TAB_IDS}
              ariaLabel={L.tabsLabel}
              value={status}
              onChange={(next) => void setStatus(next)}
              tabs={SHORTFALL_WORK_STATUSES.map((value) => ({
                value,
                label: L.tabs[value],
                count: countOf(value),
              }))}
            />
            <ResponsibleToMeSwitch
              checked={responsible.value === true}
              onCheckedChange={responsible.set}
            />
          </>
        }
        summaryItems={[
          {
            label: RESPONSIBLE_TO_ME_LABELS.chip,
            value: RESPONSIBLE_TO_ME_LABELS.chipValue,
            active: !responsible.isDefault,
            onClear: responsible.reset,
          },
        ].filter((item) => item.active)}
        onResetAll={clearFilters}
        resetDisabled={!q && responsible.isDefault}
      />
      <PageTabPanel idPrefix={TAB_IDS} value={status}>
        {query.isError ? (
          <OrderLoadError inline error={query.error} onRetry={() => void query.refetch()} />
        ) : query.isPending ? (
          <OrderTableSkeleton />
        ) : (
          <>
            <RefetchBar active={query.isFetching} label="Đang tải lại danh sách" />
            {all.length >= SHORTFALL_LIMITS.listLimit && (
              <p role="status" className="text-warning-ink mb-2 text-xs">
                {L.truncated(SHORTFALL_LIMITS.listLimit)}
              </p>
            )}
            <DataTable
              key={status}
              stickyHeader
              columns={buildShortfallColumns(status)}
              data={rows}
              rowKey={(row) => row.cardId}
              onRowClick={
                canOpenOrder
                  ? (row) => router.push(ADMIN_ROUTES.orders.shortfallCardsOf(row.orderId))
                  : undefined
              }
              emptyState={
                all.length === 0 && responsible.isDefault ? (
                  <EmptyState
                    className="rounded-none border-0 bg-transparent py-10 whitespace-normal"
                    icon={<PackageMinus className="size-8" />}
                    title={L.empty[status]}
                    description={L.emptyDescription}
                  />
                ) : (
                  <FilteredEmpty description={L.noMatch} onClear={clearFilters} />
                )
              }
              caption={L.caption(rows.length)}
              pageSize={PAGE_SIZE.md}
            />
          </>
        )}
      </PageTabPanel>
    </div>
  );
}
