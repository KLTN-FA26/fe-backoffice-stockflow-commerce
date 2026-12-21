"use client";

import { useRouter } from "next/navigation";
import { ClipboardList } from "lucide-react";

import {
  ADMIN_ROUTES,
  PRODUCER_PERMISSIONS,
  PRODUCTION_LABELS,
  PRODUCTION_ORDER_COLUMNS,
  PRODUCTION_ORDER_PERMISSIONS,
  STORAGE_KEYS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { PRODUCTION_DISPATCH_PERMISSIONS } from "@/constants/permissions";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { useRowHighlight } from "@/hooks/use-row-highlight";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useProducerDirectory } from "@/lib/references/producer-options";
import { useWarehouseDirectory } from "@/lib/references/warehouse-options";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";

import {
  buildProductionOrderColumns,
  DEFAULT_PRODUCTION_ORDER_COLUMNS,
  LOCKED_PRODUCTION_ORDER_COLUMNS,
  PRODUCTION_ORDER_COLUMN_KEYS,
  productionOrderActionsColumn,
} from "./list/columns";
import { productionOrderHeaderFilters } from "./list/header-filters";
import { ProductionOrderToolbar } from "./list/ProductionOrderToolbar";
import { useProductionOrderListState } from "./list/useProductionOrderListState";

const L = PRODUCTION_LABELS.order;
/** Ổn định giữa các lần render (`useColumnVisibility` memo theo mảng cột). */
const COLUMN_KEYS_WITHOUT_PRODUCER = PRODUCTION_ORDER_COLUMN_KEYS.filter(
  (key) => key !== PRODUCTION_ORDER_COLUMNS.PRODUCER,
);

/**
 * Thân danh sách (style Vercel, backoffice-erp-ui A). `embedded` = nằm trong tab "Tất cả" của trang có lịch: bỏ khung
 * trang / h1. Không có nút lập ở đây — lập ở tab "Cần lập đơn sản xuất" (một chỗ tạo duy nhất).
 */
export function ProductionOrderListContent({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const can = usePermissionChecker();
  const canRead = can(PRODUCTION_ORDER_PERMISSIONS.read);
  // Đơn vị sản xuất là thông tin nội bộ của điều phối (§C-G G-2, QUYET-DINH B6): không có `production-dispatch:READ` thì
  // BE bỏ tên đơn vị khỏi dòng và từ chối lọc `producerId` (403) → ẩn cột + ô lọc, không gửi tham số. UI-only — BE kiểm lại.
  const canSeeProducer = can(PRODUCTION_DISPATCH_PERMISSIONS.read);
  const s = useProductionOrderListState(canRead, canSeeProducer);
  // Vào bằng nút của toast (`?highlight=<id đơn>`): dòng vừa chạm tới nổi lên rồi mờ
  const highlight = useRowHighlight(!!s.query.data);
  const producers = useProducerDirectory(canSeeProducer && can(PRODUCER_PERMISSIONS.read));
  // Điều phối sản xuất không đọc được danh mục kho (BE) → bỏ ô lọc kho, cột kho dùng mã từ bảng sức chứa
  const warehouses = useWarehouseDirectory(can(WAREHOUSE_PERMISSIONS.read));
  const producerOptions = (producers.query.data ?? []).map((p) => ({
    value: p.id,
    label: `${p.code} · ${p.name}`,
  }));
  const warehouseOptions = (warehouses.data ?? []).map((w) => ({
    value: w.warehouseId,
    label: `${w.code} · ${w.name}`,
  }));
  // Không biết đơn vị thì cột đơn vị không có cả trong "Ẩn hiện cột" (không bật lại được một cột BE không gửi)
  const columnKeys = canSeeProducer ? PRODUCTION_ORDER_COLUMN_KEYS : COLUMN_KEYS_WITHOUT_PRODUCER;
  const columnState = useColumnVisibility(STORAGE_KEYS.adminProductionOrdersColumns, columnKeys, {
    defaults: DEFAULT_PRODUCTION_ORDER_COLUMNS,
    locked: LOCKED_PRODUCTION_ORDER_COLUMNS,
  });
  const open = (row: { id: string }) => router.push(ADMIN_ROUTES.productionOrders.detail(row.id));
  const columns = withHeaderFilters(
    [
      ...buildProductionOrderColumns(producers.byId, canSeeProducer),
      productionOrderActionsColumn(open),
    ].filter((column) => columnState.visible.some((key) => key === column.key)),
    productionOrderHeaderFilters(s, producerOptions, warehouseOptions),
  );

  const body = (
    <>
      {canRead && (
        <ProductionOrderToolbar
          s={s}
          producerOptions={producerOptions}
          warehouseOptions={warehouseOptions}
          columns={columnState}
          columnKeys={columnKeys}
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
 * Danh sách Đơn sản xuất (docs 17 §4.3): mới nhất trước, lọc trạng thái / đơn vị / kho nhận. Lập mới đi từ đợt giao còn
 * thiếu (BR-05). Xem cần `production-orders:READ` (Quản lý kho chỉ thấy kho mình — BE lọc). UI-only — Backend re-check.
 */
export function ProductionOrderList() {
  return (
    <PermissionBoundary permissions={[PRODUCTION_ORDER_PERMISSIONS.viewPage]} variant="list">
      <ProductionOrderListContent />
    </PermissionBoundary>
  );
}
