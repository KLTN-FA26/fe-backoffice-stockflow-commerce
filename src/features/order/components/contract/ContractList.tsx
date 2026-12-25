"use client";

import { FileSignature } from "lucide-react";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, ORDER_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { CONTRACT_ESIGN_LABELS as L, CONTRACT_ESIGN_PATHS as P } from "@/constants/contract-esign";
import { CONTRACT_LIST_LABELS } from "@/constants/labels-contract-list";

import { usePageConfig } from "@/hooks/use-page-config";

import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { LIST_PAGE_SIZE_OPTIONS } from "@/components/backoffice/ServerTableBody";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { PageTabPanel } from "@/components/shared/PageTabs";
import { RefetchBar } from "@/components/shared/RefetchBar";
import { Button } from "@/components/ui/button";

import { useContractList, useContractSummary } from "../../sales-contract-esign-queries";

import { ContractListStats } from "./ContractListStats";
import { ContractListToolbar } from "./ContractListToolbar";
import { CONTRACT_TAB_IDS } from "./ContractStatusTabs";
import { contractListColumns } from "./contract-list-columns";
import { useContractListFilters } from "./contract-list-filters";

const E = CONTRACT_LIST_LABELS.empty;
const ERROR_COPY = {
  pageTitle: L.title,
  notFoundTitle: L.unavailable,
  notFoundDescription: "Danh sách hợp đồng chưa được cung cấp.",
  forbiddenDescription: "Bạn không có quyền xem hợp đồng.",
  noReadDescription: "Bạn không có quyền xem hợp đồng.",
};

function ContractListContent() {
  const router = useRouter();
  const can = usePermissionChecker();
  const canOpenOrder = can(ORDER_PERMISSIONS.viewPage);
  const filters = useContractListFilters();
  const { paged, tab } = filters;
  // Mặc định "Khách tôi phụ trách" theo hồ sơ công việc: chờ quyền tải xong mới gọi, không gọi hai lần với mặc định sai
  const query = useContractList(filters.params, filters.ready);
  const { config, updateConfig } = usePageConfig(
    P.statsStorage,
    { showStats: false },
    (stored, fallback) => ({
      showStats: typeof stored.showStats === "boolean" ? stored.showStats : fallback.showStats,
    }),
  );
  const showStats = config.showStats;
  const summary = useContractSummary(showStats);
  if (query.data === null)
    return (
      <EmptyState
        icon={<FileSignature />}
        title="Chưa xem được danh sách hợp đồng"
        description={L.unavailable}
      />
    );
  const page = query.data;
  // An empty queue has nothing waiting; only a search or a further filter can fail to find something
  const queueEmpty = filters.onlyTab && tab && tab !== "all" ? E.queue[tab] : undefined;
  const filteredEmpty = filters.hasFilters && !queueEmpty;
  return (
    <div className="surface-soft space-y-3">
      <h1 className="sr-only">{L.title}</h1>
      <ContractListToolbar
        filters={filters}
        showStats={showStats}
        onToggleStats={() => updateConfig((current) => ({ showStats: !current.showStats }))}
      />
      {showStats && summary.isPending && <PageSkeleton variant="list" />}
      {showStats && summary.isError && (
        <LoadErrorState
          inline
          error={summary.error}
          copy={ERROR_COPY}
          onRetry={() => void summary.refetch()}
        />
      )}
      {showStats && summary.data && (
        <ContractListStats
          summary={summary.data}
          responsibleToMe={filters.responsibleToMe}
          narrowed={filters.hasListFilters}
        />
      )}
      <PageTabPanel idPrefix={CONTRACT_TAB_IDS} value={tab ?? "custom"}>
        {query.isPending ? (
          <PageSkeleton variant="list" />
        ) : query.isError ? (
          <LoadErrorState
            inline
            error={query.error}
            copy={ERROR_COPY}
            onRetry={() => void query.refetch()}
          />
        ) : (
          page && (
            <>
              <RefetchBar active={query.isFetching} label="Đang tải lại danh sách hợp đồng" />
              <DataTable
                columns={contractListColumns(can)}
                data={page.items}
                rowKey={(row) => row.contractId ?? row.orderId ?? ""}
                onRowClick={
                  canOpenOrder
                    ? (row) => row.orderId && router.push(ADMIN_ROUTES.orders.contract(row.orderId))
                    : undefined
                }
                stickyHeader
                caption={CONTRACT_LIST_LABELS.caption(page.items.length, page.totalElements)}
                pageSize={paged.pageSize}
                pageSizeOptions={LIST_PAGE_SIZE_OPTIONS}
                serverPagination={{
                  ...page,
                  onPageChange: paged.goToPage,
                  onPageSizeChange: paged.changePageSize,
                }}
                emptyState={
                  <EmptyState
                    icon={<FileSignature className="size-8" />}
                    title={queueEmpty ?? (filteredEmpty ? E.filtered : E.all)}
                    description={
                      queueEmpty
                        ? undefined
                        : filteredEmpty
                          ? E.filteredDescription
                          : E.allDescription
                    }
                    action={
                      filteredEmpty ? (
                        <Button variant="outline" onClick={filters.reset}>
                          {E.clear}
                        </Button>
                      ) : undefined
                    }
                  />
                }
              />
            </>
          )
        )}
      </PageTabPanel>
    </div>
  );
}
export function ContractList() {
  return (
    <PermissionBoundary permissions={[SALES_CONTRACT_PERMISSIONS.read]} variant="list">
      <ContractListContent />
    </PermissionBoundary>
  );
}
