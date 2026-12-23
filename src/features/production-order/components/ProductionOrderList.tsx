"use client";

import { useRouter } from "next/navigation";
import { ClipboardList } from "lucide-react";

import {
  ADMIN_ROUTES,
  PRODUCTION_LABELS,
  PRODUCTION_ORDER_PERMISSIONS,
  STORAGE_KEYS,
  WAREHOUSE_PERMISSIONS,
  WORKSHOP_PERMISSIONS,
} from "@/constants";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { useRowHighlight } from "@/hooks/use-row-highlight";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useWarehouseDirectory } from "@/lib/references/warehouse-options";
import { useWorkshopDirectory, workshopWithWarehouse } from "@/lib/references/workshop-options";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";

import {
  DEFAULT_PRODUCTION_ORDER_COLUMNS,
  LOCKED_PRODUCTION_ORDER_COLUMNS,
  PRODUCTION_ORDER_COLUMN_KEYS,
  PRODUCTION_ORDER_LIST_COLUMNS,
  productionOrderActionsColumn,
} from "./list/columns";
import { productionOrderHeaderFilters } from "./list/header-filters";
import { ProductionOrderToolbar } from "./list/ProductionOrderToolbar";
import { useProductionOrderListState } from "./list/useProductionOrderListState";

const L = PRODUCTION_LABELS.order;

/**
 * Thân danh sách (style Vercel, backoffice-erp-ui A). `embedded` = nằm trong tab "Tất cả" của trang có lịch: bỏ khung
 * trang / h1. Không có nút lập ở đây — lập ở tab "Cần lập đơn sản xuất" (một chỗ tạo duy nhất).
 */
export function ProductionOrderListContent({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const can = usePermissionChecker();
  const canRead = can(PRODUCTION_ORDER_PERMISSIONS.read);
  const s = useProductionOrderListState(canRead);
  // Vào bằng nút của toast (`?highlight=<id đơn>`): dòng vừa chạm tới nổi lên rồi mờ
  const highlight = useRowHighlight(!!s.query.data);
  // Tên xưởng BE kèm trên từng dòng; danh sách xưởng chỉ để lọc (workshops:READ)
  const workshops = useWorkshopDirectory(can(WORKSHOP_PERMISSIONS.read));
  // Điều phối sản xuất không đọc được danh mục kho (BE) → bỏ ô lọc kho, cột kho dùng mã từ bảng sức chứa
  const warehouses = useWarehouseDirectory(can(WAREHOUSE_PERMISSIONS.read));
  const workshopOptions = workshops.items.map((w) => ({
    value: w.id,
    label: workshopWithWarehouse(w),
  }));
  const warehouseOptions = (warehouses.data ?? []).map((w) => ({
    value: w.warehouseId,
    label: `${w.code} · ${w.name}`,
  }));
  const columnState = useColumnVisibility(
    STORAGE_KEYS.adminProductionOrdersColumns,
    PRODUCTION_ORDER_COLUMN_KEYS,
    { defaults: DEFAULT_PRODUCTION_ORDER_COLUMNS, locked: LOCKED_PRODUCTION_ORDER_COLUMNS },
  );
  const open = (row: { id: string }) => router.push(ADMIN_ROUTES.productionOrders.detail(row.id));
  const columns = withHeaderFilters(
    [...PRODUCTION_ORDER_LIST_COLUMNS, productionOrderActionsColumn(open)].filter((column) =>
      columnState.visible.some((key) => key === column.key),
    ),
    productionOrderHeaderFilters(s, workshopOptions, warehouseOptions),
  );

  const body = (
    <>
      {canRead && (
        <ProductionOrderToolbar
          s={s}
          workshopOptions={workshopOptions}
          warehouseOptions={warehouseOptions}
          columns={columnState}
        />
      )}
      <ServerTableBody
        query={s.query}
        canRead={canRead}
        columns={columns}
        rowKey={(row) => row.id}
        rowHighlight={(row) => highlight.phaseOf(row.id)}
        onRowClick={open}
        emptyInTable
        noun={L.noun}
        errorCopy={L.errorCopy}
        hasFilters={s.hasFilters}
        onClearFilters={s.clearFilters}
        empty={{
          icon: <ClipboardList className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        pageSize={s.pageSize}
        onPageChange={s.setPage}
        onPageSizeChange={s.changePageSize}
        stickyHeader
      />
    </>
  );
  if (embedded) return body;
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {body}
    </div>
  );
}

/**
 * Danh sách Đơn sản xuất (docs 17 §4.3): mới nhất trước, lọc trạng thái / xưởng / kho nhận. Lập mới đi từ đợt giao còn
 * thiếu (BR-05). Xem cần `production-orders:READ` (Quản lý kho chỉ thấy kho mình — BE lọc). UI-only — Backend re-check.
 */
export function ProductionOrderList() {
  return (
    <PermissionBoundary permissions={[PRODUCTION_ORDER_PERMISSIONS.viewPage]} variant="list">
      <ProductionOrderListContent />
    </PermissionBoundary>
  );
}
