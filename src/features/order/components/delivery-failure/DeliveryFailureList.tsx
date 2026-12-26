"use client";

import { PackageX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

import {
  ADMIN_ROUTES,
  DELIVERY_FAILURE_LABELS,
  DELIVERY_FAILURE_LIMITS,
  ORDER_PERMISSIONS,
  PAGE_SIZE,
  STORAGE_KEYS,
} from "@/constants";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { useCan } from "@/lib/auth";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { hasOwnMenu, useWorkProfile } from "@/components/backoffice/work-profiles";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { RefetchBar } from "@/components/shared/RefetchBar";

import { isUndecidedCase } from "../../delivery-failure-lifecycle";
import { useDeliveryFailureCount, useDeliveryFailures } from "../../delivery-failure-queries";
import { matchesDeliveryFailure } from "../../list-filters";
import { FilteredEmpty } from "../FilteredEmpty";
import { OrderLoadError } from "../OrderLoadError";
import { OrderPermissionGate } from "../OrderPermissionGate";
import { OrderTableSkeleton } from "../OrderSkeletons";

import {
  buildDeliveryFailureColumns,
  DELIVERY_FAILURE_COLUMNS,
  DELIVERY_FAILURE_DEFAULT_COLUMNS,
  DELIVERY_FAILURE_LOCKED,
  DELIVERY_FAILURE_OFFICE_COLUMNS,
} from "./columns";
import { failureReasonLabel } from "./DeliveryFailureStatus";
import { DeliveryFailureToolbar } from "./DeliveryFailureToolbar";
import {
  deliveryFailureHeaderFilters,
  useDeliveryFailureFilters,
} from "./useDeliveryFailureFilters";

const L = DELIVERY_FAILURE_LABELS;
const ROUTE_SEGMENT = ADMIN_ROUTES.orders.deliveryFailures.split("/").at(-1);

/**
 * "Lô hàng hoàn về" (WF-05, D58 §2.A; BE `GET /orders/delivery-failures`): các ca bên vận chuyển báo hoàn — mọi hồ sơ mở ở "Tất cả"
 * (ca chờ quyết = `?status=OPEN`: mọi hàng hoàn trừ LOST / DAMAGED, kể cả hàng còn đang về); hàng xếp ca đổi gần nhất trước. Cột hạn trả lời, cách giao lại, phí; lọc
 * "Quá hạn trả lời" trên URL. Danh sách chỉ dẫn sang trang đơn — quyết định ở khối ca của chi tiết đơn. Đọc cần
 * `sales-orders:READ` (WM chỉ thấy ca hàng về kho mình).
 */
export function DeliveryFailureList() {
  useBreadcrumbLabel(ROUTE_SEGMENT, L.title);
  return (
    <OrderPermissionGate permissions={[ORDER_PERMISSIONS.read]} variant="list">
      <DeliveryFailureListContent />
    </OrderPermissionGate>
  );
}

function DeliveryFailureListContent() {
  const router = useRouter();
  const canOpenOrder = useCan(ORDER_PERMISSIONS.viewPage);
  const filters = useDeliveryFailureFilters();
  const { profile } = useWorkProfile();
  const query = useDeliveryFailures(filters.params, { enabled: filters.ready });
  const columnState = useColumnVisibility(
    STORAGE_KEYS.adminDeliveryFailuresColumns,
    DELIVERY_FAILURE_COLUMNS,
    {
      locked: DELIVERY_FAILURE_LOCKED,
      defaults: hasOwnMenu(profile)
        ? DELIVERY_FAILURE_OFFICE_COLUMNS
        : DELIVERY_FAILURE_DEFAULT_COLUMNS,
      added: ["customer"],
    },
  );
  // UI-only — Backend phải re-check (DeliveryFailureController @RequiresPermission sales-orders:READ)
  const columns = withHeaderFilters(
    buildDeliveryFailureColumns(canOpenOrder).filter((column) =>
      columnState.visible.some((key) => key === column.key),
    ),
    deliveryFailureHeaderFilters(filters),
  );
  // Thứ tự do BE giữ (đổi gần nhất trước) — FE không sắp lại, kể cả khi đổi tab / bộ lọc
  const all = useMemo(() => query.data ?? [], [query.data]);
  // Ô tìm + lọc cột chạy ở FE trên mọi hồ sơ đã tải (BE không có tham số tìm) — gõ chữ không gọi lại API
  const rows = filters.rowFilterActive
    ? all.filter((row) =>
        matchesDeliveryFailure(
          row,
          filters.q,
          failureReasonLabel(row.failureReason),
          filters.columns.values,
        ),
      )
    : all;
  // BE trả đổi gần nhất trước và cắt ở `limit`: chạm trần thì ca cũ nhất có thể không có trong danh sách
  const truncated = all.length >= DELIVERY_FAILURE_LIMITS.listLimit;
  // Chạm trần → hỏi tổng thật cùng bộ lọc (Q-7) để nói còn bao nhiêu hồ sơ chưa hiện
  const total = useDeliveryFailureCount(filters.params, truncated);

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.title}</h1>
      <DeliveryFailureToolbar filters={filters} columns={columnState} />
      {query.isError ? (
        <OrderLoadError inline error={query.error} onRetry={() => void query.refetch()} />
      ) : query.isPending ? (
        <OrderTableSkeleton />
      ) : (
        <>
          <RefetchBar active={query.isFetching} label="Đang tải lại danh sách" />
          {truncated && (
            <p role="status" className="text-warning-ink mb-2 text-xs">
              {total.data !== undefined
                ? L.truncatedOf(DELIVERY_FAILURE_LIMITS.listLimit, total.data)
                : L.truncated(DELIVERY_FAILURE_LIMITS.listLimit)}
            </p>
          )}
          <DataTable
            stickyHeader
            columns={columns}
            data={rows}
            rowKey={(row) => row.caseId}
            flagRow={isUndecidedCase}
            onRowClick={
              canOpenOrder
                ? (row) => router.push(ADMIN_ROUTES.orders.deliveryFailureCases(row.orderId))
                : undefined
            }
            // Rỗng nằm TRONG thân bảng, giữ header để còn lọc ở cột (backoffice-erp-ui A7); hai loại rỗng tách riêng
            emptyState={
              all.length === 0 && !filters.active ? (
                <EmptyState
                  className="rounded-none border-0 bg-transparent py-10 whitespace-normal"
                  icon={<PackageX className="size-8" />}
                  title={filters.status === "OPEN" ? L.emptyAwaiting.title : L.emptyAll.title}
                  description={
                    filters.status === "OPEN" ? L.emptyAwaiting.description : L.emptyAll.description
                  }
                />
              ) : (
                <FilteredEmpty description={L.list.noMatch} onClear={filters.clear} />
              )
            }
            caption={
              filters.rowFilterActive
                ? L.list.filteredCaption(rows.length, all.length)
                : L.caption(all.length)
            }
            pageSize={PAGE_SIZE.md}
          />
        </>
      )}
    </div>
  );
}
