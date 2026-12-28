"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CupSoda, XCircle } from "lucide-react";

import {
  ADMIN_ROUTES,
  CUSTOMER_PERMISSIONS,
  CUSTOMER_SKU_LABELS,
  CUSTOMER_SKU_PAGE_LABELS as L,
  PAGE_SIZE,
  UI_LABELS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { useCustomerSkuTransition } from "@/components/backoffice/CustomerSkuTransition";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import { useCustomerSkuList } from "../../queries";
import { customerSkuHeaderFilters } from "./customer-sku-header-filters";
import { customerSkuListColumns } from "./customer-sku-list-columns";
import { CustomerSkuListToolbar } from "./CustomerSkuListToolbar";
import { useCustomerSkuColumns } from "./use-customer-sku-columns";
import { useCustomerSkuFilters } from "./use-customer-sku-filters";

const EMPTY_CLASS = "rounded-none border-0 bg-transparent py-10 whitespace-normal";

/**
 * SKU riêng của mọi khách (docs 01 §4.8, chốt lại 2026-12-28) — trang "Danh sách" cùng dáng trang Quy cách: lọc trên
 * header từng cột (URL), sắp xếp và phân trang ở máy chủ. Không có nút tạo: SKU có khi thiết kế được duyệt.
 */
export function CustomerSkuList() {
  const router = useRouter();
  const can = usePermissionChecker();
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE.md);
  const filters = useCustomerSkuFilters(pageSize);
  const columns = useCustomerSkuColumns();
  const query = useCustomerSkuList(filters.params);
  const { start, busy, feedback } = useCustomerSkuTransition();

  if (query.isPending) return <PageSkeleton variant="list" />;
  if (query.isError && !query.data) {
    return (
      <div className="surface-soft">
        <h1 className="sr-only">{L.navLabel}</h1>
        <EmptyState
          icon={<XCircle className="size-8" />}
          title={L.listError}
          description={L.listErrorDescription}
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>
              {UI_LABELS.common.retry}
            </Button>
          }
        />
      </div>
    );
  }

  const { items: rows, ...page } = query.data;
  const canPickCustomer = can(CUSTOMER_PERMISSIONS.read);
  const [sortKey = "", sortDir] = filters.state.sort.split(",");
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.navLabel}</h1>
      <CustomerSkuListToolbar
        filters={filters}
        columns={columns}
        rows={rows}
        canPickCustomer={canPickCustomer}
      />
      {feedback}
      <DataTable
        data={rows}
        columns={withHeaderFilters(
          customerSkuListColumns({ can, busy, onAction: start }).filter((column) =>
            columns.visible.some((key) => key === column.key),
          ),
          customerSkuHeaderFilters(filters, canPickCustomer),
        )}
        rowKey={(row) => row.id}
        caption={L.shown(rows.length)}
        onRowClick={(row) => router.push(ADMIN_ROUTES.customerSkus.detail(row.id))}
        stickyHeader
        pageSize={pageSize}
        serverPagination={{
          ...page,
          onPageChange: (next) => filters.setPage(next + 1),
          onPageSizeChange: (size) => {
            setPageSize(size);
            filters.setPage(1);
          },
        }}
        serverSorting={{
          key: sortKey || null,
          direction: sortDir === "desc" ? "desc" : "asc",
          // Key của cột sắp xếp được trùng tên tham số `sort` của BE
          onChange: (key, direction) => filters.setSort(`${key},${direction}`),
        }}
        emptyState={
          <EmptyState
            className={EMPTY_CLASS}
            icon={<CupSoda className="size-8" />}
            title={filters.hasFilters ? CUSTOMER_SKU_LABELS.noResults : L.empty}
            description={filters.hasFilters ? L.noMatch : L.emptyDescription}
            action={
              filters.hasFilters && (
                <Button type="button" variant="outline" size="sm" onClick={filters.reset}>
                  {CUSTOMER_SKU_LABELS.clearFilters}
                </Button>
              )
            }
          />
        }
      />
    </div>
  );
}
