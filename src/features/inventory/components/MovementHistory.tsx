"use client";

import {
  INVENTORY_LABELS,
  INVENTORY_PAGE_SIZES,
  INVENTORY_STORAGE_KEYS,
} from "@/constants/inventory";
import { INVENTORY_PERMISSIONS } from "@/constants/permissions";

import { useDebouncedValue } from "@/hooks/use-debounced-value";

import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { useMovements } from "../queries";
import { useInventoryColumns } from "../use-inventory-columns";
import { useInventoryListFilters } from "../use-list-filters";
import {
  InventoryError,
  InventoryInvalidPage,
  InventoryNoFilterResults,
  InventoryNoMovements,
  InventoryOffline,
} from "./InventoryFeedback";
import { buildMovementColumns } from "./inventory-columns";
import { isInvalidPage, serverPage } from "./inventory-page";
import { InventoryPermissionGate } from "./InventoryPermissionGate";
import { inventoryHeaderFilters, InventoryToolbar } from "./InventoryToolbar";

const MOVEMENT_COLUMNS = buildMovementColumns();
const COLUMN_KEYS = MOVEMENT_COLUMNS.map((c) => c.key);
const COLUMN_OPTIONS = MOVEMENT_COLUMNS.map((c) => ({ value: c.key, label: c.header }));
/** Thời điểm + SKU định danh dòng sổ (không có trang chi tiết) — luôn hiện. */
const LOCKED = ["occurredAt", "sku"];

export function MovementHistory() {
  return (
    <InventoryPermissionGate
      allOf={[INVENTORY_PERMISSIONS.movementViewPage, INVENTORY_PERMISSIONS.movementRead]}
      variant="list"
    >
      <MovementHistoryContent />
    </InventoryPermissionGate>
  );
}

function MovementHistoryContent() {
  const state = useInventoryListFilters(INVENTORY_STORAGE_KEYS.movements);
  const columns = useInventoryColumns(INVENTORY_STORAGE_KEYS.movementColumns, COLUMN_KEYS, LOCKED);
  // Ô gõ ghi URL ngay; request dùng giá trị debounce 300ms như các trang danh sách khác
  const sku = useDebouncedValue(state.filters.sku.trim(), 300);
  const location = useDebouncedValue(state.filters.location.trim(), 300);
  const query = useMovements({
    page: state.page - 1,
    size: state.size,
    sku: sku || undefined,
    location: location || undefined,
    type: state.filters.type ?? undefined,
  });
  const tableColumns = withHeaderFilters(
    MOVEMENT_COLUMNS.filter((c) => columns.visible.includes(c.key)),
    inventoryHeaderFilters(state, "movement"),
  );
  const data = query.data;
  return (
    // Trang danh sách kiểu Vercel (backoffice-erp-ui A): không tiêu đề hiển thị — breadcrumb là tên trang.
    <div className="surface-soft space-y-[var(--card-pad)]">
      <h1 className="sr-only">{INVENTORY_LABELS.movementTitle}</h1>
      <InventoryOffline />
      <InventoryToolbar
        state={state}
        mode="movement"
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
              rowKey={(row) => row.movementId}
              caption={INVENTORY_LABELS.movementTitle}
              pageSize={state.size}
              pageSizeOptions={INVENTORY_PAGE_SIZES}
              serverPagination={serverPage(data, state)}
              emptyState={
                isInvalidPage(data) ? (
                  <InventoryInvalidPage toFirstPage={() => void state.setPage(1)} />
                ) : state.hasFilters ? (
                  <InventoryNoFilterResults reset={() => void state.reset()} />
                ) : (
                  <InventoryNoMovements />
                )
              }
            />
          </section>
        )
      )}
    </div>
  );
}
