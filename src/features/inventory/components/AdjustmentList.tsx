"use client";

import { useState } from "react";

import {
  INVENTORY_LABELS,
  INVENTORY_PAGE_SIZES,
  INVENTORY_STORAGE_KEYS,
} from "@/constants/inventory";
import { INVENTORY_PERMISSIONS } from "@/constants/permissions";

import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePermissionChecker } from "@/lib/auth";

import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import { useAdjustments } from "../queries";
import { useInventoryListFilters } from "../use-list-filters";
import { AdjustmentCreateDialog } from "./AdjustmentCreateDialog";
import { useAdjustmentRowDialogs } from "./AdjustmentRowDialogs";
import {
  InventoryError,
  InventoryInvalidPage,
  InventoryNoFilterResults,
  InventoryOffline,
} from "./InventoryFeedback";
import { buildAdjustmentColumns, isPendingAdjustment } from "./inventory-columns";
import { isInvalidPage, serverPage } from "./inventory-page";
import { InventoryPermissionGate } from "./InventoryPermissionGate";
import { inventoryHeaderFilters, InventoryToolbar } from "./InventoryToolbar";

const ADJUSTMENT_COLUMNS = buildAdjustmentColumns();
const ACTIONS = "actions";
const DATA_COLUMNS = ADJUSTMENT_COLUMNS.filter((c) => c.key !== ACTIONS);
const COLUMN_KEYS = DATA_COLUMNS.map((c) => c.key);
const COLUMN_OPTIONS = DATA_COLUMNS.map((c) => ({ value: c.key, label: c.header }));
/** Số phiếu (link sang chi tiết) — luôn hiện. */
const VISIBILITY = { locked: ["number"] };

export function AdjustmentList() {
  return (
    <InventoryPermissionGate
      allOf={[INVENTORY_PERMISSIONS.adjustmentViewPage, INVENTORY_PERMISSIONS.adjustmentRead]}
      variant="list"
    >
      <AdjustmentListContent />
    </InventoryPermissionGate>
  );
}

function AdjustmentListContent() {
  const [creating, setCreating] = useState(false);
  const can = usePermissionChecker();
  const canCreate = can(INVENTORY_PERMISSIONS.stockUpdate);
  const state = useInventoryListFilters(INVENTORY_STORAGE_KEYS.adjustments);
  const columns = useColumnVisibility(
    INVENTORY_STORAGE_KEYS.adjustmentColumns,
    COLUMN_KEYS,
    VISIBILITY,
  );
  // Ô gõ ghi URL ngay; request dùng giá trị debounce 300ms như các trang danh sách khác
  const sku = useDebouncedValue(state.filters.sku.trim(), 300);
  const location = useDebouncedValue(state.filters.location.trim(), 300);
  const query = useAdjustments({
    page: state.page - 1,
    size: state.size,
    sku: sku || undefined,
    location: location || undefined,
    status: state.filters.status ?? undefined,
  });
  const rowDialogs = useAdjustmentRowDialogs(query.data?.items ?? []);
  const tableColumns = withHeaderFilters(
    buildAdjustmentColumns(rowDialogs).filter(
      (c) => c.key === ACTIONS || columns.visible.includes(c.key),
    ),
    inventoryHeaderFilters(state, "adjustment"),
  );
  const data = query.data;
  return (
    // Trang danh sách kiểu Vercel (backoffice-erp-ui A): không tiêu đề hiển thị — breadcrumb là tên trang; nút tạo mới
    // nằm trên thanh breadcrumb, không trong toolbar.
    <div className="surface-soft space-y-[var(--card-pad)]">
      <h1 className="sr-only">{INVENTORY_LABELS.adjustmentTitle}</h1>
      {canCreate && (
        <HeaderActions>
          <HeaderCreateButton
            aria-label={INVENTORY_LABELS.createAdjustmentAria}
            tooltip={INVENTORY_LABELS.createAdjustmentTooltip}
            onClick={() => setCreating(true)}
          />
        </HeaderActions>
      )}
      <InventoryOffline />
      {rowDialogs.dialogs}
      <AdjustmentCreateDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(adjustment) => {
          setCreating(false);
          rowDialogs.onView(adjustment);
        }}
      />
      <InventoryToolbar
        state={state}
        mode="adjustment"
        columnOptions={COLUMN_OPTIONS}
        columns={columns}
      />
      {query.isFetching && !query.isLoading && (
        <div role="status" aria-label={INVENTORY_LABELS.fetching} className="bg-info h-1" />
      )}
      {query.isLoading ? (
        <PageSkeleton variant="list" />
      ) : query.isError ? (
        <InventoryError error={query.error} retry={() => void query.refetch()} />
      ) : (
        data && (
          <section aria-busy={query.isFetching}>
            {/* Rỗng vẫn giữ bảng + header để còn bỏ lọc ở cột (backoffice-erp-ui A7) */}
            <DataTable
              stickyHeader
              columns={tableColumns}
              data={data.items}
              rowKey={(row) => row.adjustmentId}
              flagRow={isPendingAdjustment}
              caption={INVENTORY_LABELS.adjustmentTitle}
              pageSize={state.size}
              pageSizeOptions={INVENTORY_PAGE_SIZES}
              serverPagination={serverPage(data, state)}
              emptyState={
                isInvalidPage(data) ? (
                  <InventoryInvalidPage toFirstPage={() => void state.setPage(1)} />
                ) : state.hasFilters ? (
                  <InventoryNoFilterResults reset={() => void state.reset()} />
                ) : (
                  <EmptyState
                    title={INVENTORY_LABELS.noAdjustments}
                    description={INVENTORY_LABELS.noAdjustmentsDescription}
                    // Chưa có dữ liệu → CTA tạo phiếu đầu tiên (api-conventions §8)
                    action={
                      canCreate && (
                        <Button size="sm" variant="outline" onClick={() => setCreating(true)}>
                          {INVENTORY_LABELS.createAdjustment}
                        </Button>
                      )
                    }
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
