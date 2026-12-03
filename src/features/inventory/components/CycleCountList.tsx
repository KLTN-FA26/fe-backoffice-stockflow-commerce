"use client";

import { useState } from "react";

import { WORKSPACE_PATHS } from "@/constants";
import { CYCLE_COUNT_CREATE_LABELS, CYCLE_COUNT_LABELS } from "@/constants/cycle-count";
import { INVENTORY_PAGE_SIZES } from "@/constants/inventory";
import { CYCLE_COUNT_PERMISSIONS } from "@/constants/permissions";

import { useAuthStore, useCan } from "@/lib/auth";
import { useWorkspaceHref, useWorkspaceWarehouse } from "@/lib/workspace";

import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { RefetchBar } from "@/components/shared/RefetchBar";

import { useCycleCounts } from "../cycle-count-queries";
import { filterCycleCountsOnPage } from "../cycle-count-selectors";
import { useCycleCountFilters } from "../use-cycle-count-filters";
import { buildCycleCountColumns, isOpenCycleCount } from "./cycle-count-columns";
import { cycleCountHeaderFilters } from "./cycle-count-header-filters";
import { CycleCountCreateDialog } from "./CycleCountCreateDialog";
import { CycleCountToolbar } from "./CycleCountToolbar";
import {
  InventoryError,
  InventoryInvalidPage,
  InventoryNoFilterResults,
  InventoryOffline,
} from "./InventoryFeedback";
import { isInvalidPage, serverPage } from "./inventory-page";
import { InventoryPermissionGate } from "./InventoryPermissionGate";
import { useCycleCountColumns } from "./useCycleCountColumns";

const L = CYCLE_COUNT_LABELS;

export function CycleCountList() {
  return (
    <InventoryPermissionGate
      allOf={[CYCLE_COUNT_PERMISSIONS.viewPage, CYCLE_COUNT_PERMISSIONS.read]}
      variant="list"
    >
      <CycleCountListContent />
    </InventoryPermissionGate>
  );
}

function CycleCountListContent() {
  const state = useCycleCountFilters();
  const visibleColumns = useCycleCountColumns();
  // UI-only — Backend phải re-check (inventory-cycle-counts:CREATE, docs 20 §4.2 a)
  const canPlan = useCan(CYCLE_COUNT_PERMISSIONS.create);
  const [planning, setPlanning] = useState(false);
  const warehouse = useWorkspaceWarehouse();
  const href = useWorkspaceHref();
  const meId = useAuthStore((auth) => auth.user?.userId ?? null);
  const columns = withHeaderFilters(
    buildCycleCountColumns(
      visibleColumns.visible,
      (id) => href(WORKSPACE_PATHS.cycleCount(id)),
      meId,
    ),
    cycleCountHeaderFilters(state),
  );
  const query = useCycleCounts({
    page: state.page - 1,
    size: state.size,
    status: state.status ?? undefined,
    warehouseId: warehouse.id,
    assignedUserId: state.mine && meId ? meId : undefined,
  });
  return (
    // Trang danh sách style Vercel (`.surface-soft`, mẫu ProductList): không tiêu đề hiển thị — breadcrumb là tên
    // trang. Phiếu do quản lý kho lập tay (nút "Tạo mới" trên thanh breadcrumb) hoặc hệ thống tự mở khi báo thiếu thùng.
    <div className="surface-soft">
      <h1 className="sr-only">{L.title}</h1>
      {/* Banner mất mạng cách toolbar như thanh Cấu hình; online → div rỗng, ẩn */}
      <div className="mb-3 empty:hidden">
        <InventoryOffline />
      </div>
      {/* Nút "Tạo mới" trên thanh breadcrumb (backoffice-erp-ui A1), không nằm trong toolbar */}
      {canPlan && (
        <HeaderActions>
          <HeaderCreateButton
            aria-label={CYCLE_COUNT_CREATE_LABELS.createAria}
            tooltip={CYCLE_COUNT_CREATE_LABELS.title}
            onClick={() => setPlanning(true)}
          />
        </HeaderActions>
      )}
      <CycleCountToolbar state={state} columns={visibleColumns} />
      {planning && <CycleCountCreateDialog onClose={() => setPlanning(false)} />}
      {query.isLoading ? (
        <PageSkeleton variant="list" />
      ) : query.isError ? (
        <InventoryError error={query.error} retry={() => void query.refetch()} />
      ) : (
        query.data && (
          <section aria-busy={query.isFetching}>
            <RefetchBar
              active={query.isFetching && !query.isLoading}
              label={L.fetching}
              className="-mt-0.5"
            />
            {/* Rỗng vẫn giữ bảng + header, thông báo nằm trong thân bảng (backoffice-erp-ui A7) */}
            <DataTable
              stickyHeader
              columns={columns}
              data={filterCycleCountsOnPage(query.data.items, state.pageFilters)}
              rowKey={(row) => row.id}
              flagRow={isOpenCycleCount}
              caption={L.title}
              pageSize={state.size}
              pageSizeOptions={INVENTORY_PAGE_SIZES}
              serverPagination={serverPage(query.data, state)}
              emptyState={
                isInvalidPage(query.data) ? (
                  <InventoryInvalidPage
                    className={IN_TABLE_EMPTY_CLASS}
                    toFirstPage={() => void state.setPage(1)}
                  />
                ) : state.hasFilters ? (
                  // Có lọc (kể cả lọc trên trang) → "không tìm thấy" + Bỏ bộ lọc, khác "chưa có phiếu"
                  <InventoryNoFilterResults
                    className={IN_TABLE_EMPTY_CLASS}
                    reset={() => void state.reset()}
                  />
                ) : (
                  <EmptyState
                    className={IN_TABLE_EMPTY_CLASS}
                    title={L.noCounts}
                    description={L.noCountsDescription}
                  />
                )
              }
            />
          </section>
        )
      )}
    </div>
  );
}
