"use client";

import { PackageMinus } from "lucide-react";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import {
  ADMIN_ROUTES,
  ORDER_PERMISSIONS,
  PAGE_SIZE,
  SHORTFALL_LABELS,
  SHORTFALL_LIMITS,
  SHORTFALL_WORK_STATUSES,
} from "@/constants";
import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-order";
import { useCan } from "@/lib/auth";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { textIncludes } from "@/lib/text-match";

import { useResponsibleToMeFilter } from "@/components/backoffice/work-profiles";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { RefetchBar } from "@/components/shared/RefetchBar";

import { useShortfallCards } from "../../shortfall-card-queries";
import { FilteredEmpty } from "../FilteredEmpty";
import { OrderLoadError } from "../OrderLoadError";
import { OrderPermissionGate } from "../OrderPermissionGate";
import { OrderTableSkeleton } from "../OrderSkeletons";

import { buildShortfallColumns } from "./shortfall-columns";

const L = SHORTFALL_LABELS;
const ROUTE_SEGMENT = ADMIN_ROUTES.orders.shortfallCards.split("/").at(-1);
type Status = (typeof SHORTFALL_WORK_STATUSES)[number];
const STATUS_OPTIONS = SHORTFALL_WORK_STATUSES.map((value) => ({
  value,
  label: L.statuses[value],
}));

/**
 * "Thẻ giao thiếu chờ Sale" (P7, docs 17 §4.16 bước 72–73; GT-43, hợp đồng API P8 §L1; BE `GET /orders/shortfall-cards
 * ?status&responsibleToMe`): hai tab `SENT` (chờ Sale chọn hướng) / `ANSWERED` (bớt chọn sẵn, chờ thực hiện); mặc định
 * `ANSWERED`. Danh sách chỉ dẫn sang khối thẻ của chi tiết đơn — chọn / thực hiện ở đó.
 */
export function ShortfallCardList() {
  useBreadcrumbLabel(ROUTE_SEGMENT, L.list.title);
  return (
    <OrderPermissionGate permissions={[ORDER_PERMISSIONS.read]} variant="list">
      <ShortfallCardListContent />
    </OrderPermissionGate>
  );
}

function ShortfallCardListContent() {
  const canOpenOrder = useCan(ORDER_PERMISSIONS.read);
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [status, setStatus] = useQueryState(
    "status",
    parseAsStringLiteral(SHORTFALL_WORK_STATUSES).withDefault("ANSWERED"),
  );
  const responsible = useResponsibleToMeFilter();
  const query = useShortfallCards(
    { status, responsibleToMe: responsible.value === true },
    responsible.value !== undefined,
  );
  const all = query.data ?? [];
  const rows = q.trim()
    ? all.filter((row) =>
        [row.orderNumber, row.code, row.shipmentCode].some((value) => textIncludes(value, q)),
      )
    : all;
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.list.title}</h1>
      <ListToolbar<Status, never, never>
        controlsIn="summary"
        search={q}
        onSearchChange={(next) => void setQ(next || null)}
        statusOptions={STATUS_OPTIONS}
        selectedStatuses={[status]}
        onToggleStatus={(value) => void setStatus(value === "ANSWERED" ? null : value)}
        onClearStatuses={() => void setStatus(null)}
        hasStatusFilter={status !== "ANSWERED"}
        summaryItems={[
          {
            label: L.list.columns.status,
            value: L.statuses[status],
            active: status !== "ANSWERED",
            onClear: () => void setStatus(null),
          },
          {
            label: RESPONSIBLE_TO_ME_LABELS.chip,
            value: responsible.value
              ? RESPONSIBLE_TO_ME_LABELS.chipValue
              : RESPONSIBLE_TO_ME_LABELS.allValue,
            active: !responsible.isDefault,
            onClear: responsible.reset,
          },
        ].filter((item) => item.active)}
        onResetAll={() => {
          void setQ(null);
          void setStatus(null);
          responsible.reset();
        }}
        resetDisabled={!q && status === "ANSWERED" && responsible.isDefault}
      />
      {query.isError ? (
        <OrderLoadError inline error={query.error} onRetry={() => void query.refetch()} />
      ) : query.isPending ? (
        <OrderTableSkeleton />
      ) : (
        <>
          <RefetchBar active={query.isFetching} label="Đang tải lại danh sách" />
          {all.length >= SHORTFALL_LIMITS.listLimit && (
            <p role="status" className="text-warning-ink mb-2 text-xs">
              {L.list.truncated(SHORTFALL_LIMITS.listLimit)}
            </p>
          )}
          <DataTable
            stickyHeader
            columns={buildShortfallColumns(canOpenOrder)}
            data={rows}
            rowKey={(row) => row.cardId}
            emptyState={
              all.length === 0 ? (
                <EmptyState
                  className="rounded-none border-0 bg-transparent py-10 whitespace-normal"
                  icon={<PackageMinus className="size-8" />}
                  title={L.list.emptyTitle}
                  description={L.list.emptyDescription}
                />
              ) : (
                <FilteredEmpty description={L.list.emptyTitle} onClear={() => void setQ(null)} />
              )
            }
            caption={L.list.caption(rows.length)}
            pageSize={PAGE_SIZE.md}
          />
        </>
      )}
    </div>
  );
}
