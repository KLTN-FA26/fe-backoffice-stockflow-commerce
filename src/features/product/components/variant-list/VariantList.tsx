"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Package, XCircle } from "lucide-react";

import { ADMIN_ROUTES, PAGE_SIZE } from "@/constants";
import { statusLabelVi } from "@/lib/status-map";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListToolbar, type ListSummaryItem } from "@/components/shared/ListToolbar";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { Button } from "@/components/ui/button";

import { useCategories } from "../../queries";
import { useAllVariants } from "../../variant-queries";
import { useVariantListFilters } from "./use-variant-list-filters";
import {
  SORTABLE_COLUMNS,
  variantListColumns,
  variantListHeaderFilters,
} from "./variant-list-columns";

import type { VariantListItem } from "../../variant-list-schemas";

const EMPTY_CLASS = "rounded-none border-0 bg-transparent py-10 whitespace-normal";

/**
 * Danh sách quy cách (biến thể) của mọi sản phẩm — BE `GET /variants` (plan 2026-12-02 §5.2.1, A3). Trang loại
 * "Danh sách" kiểu Vercel: không title hiển thị, lọc trên header từng cột (URL), phân trang và sắp xếp phía server.
 */
export function VariantList() {
  const router = useRouter();
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE.md);
  const filters = useVariantListFilters(pageSize);
  const query = useAllVariants(filters.params);
  const categories = useCategories();

  const rows = query.data?.items ?? [];
  const open = (row: VariantListItem) =>
    router.push(ADMIN_ROUTES.products.variant(row.productId, row.variantId));
  const categoryOptions = (categories.data?.items ?? [])
    .filter((c) => c.active !== false)
    .map((c) => ({ value: c.categoryId, label: c.name.vi }));
  const [sortKey = null, sortDir] = filters.state.sort ? filters.state.sort.split(",") : [];

  const { state, set } = filters;
  const summaryItems: ListSummaryItem[] = [
    { label: "Tìm kiếm", value: state.q, active: state.q !== "", onClear: () => set({ q: "" }) },
    {
      label: "Mã SKU",
      value: state.sku,
      active: state.sku !== "",
      onClear: () => set({ sku: "" }),
    },
    {
      label: "Sản phẩm",
      value: rows.find((r) => r.productId === state.product)?.productName ?? state.product,
      active: state.product !== null,
      onClear: () => set({ product: null }),
    },
    {
      label: "Danh mục",
      value: categoryOptions.find((c) => c.value === state.category)?.label ?? state.category,
      active: state.category !== null,
      onClear: () => set({ category: null }),
    },
    {
      label: "Trạng thái",
      value: state.status.map((s) => statusLabelVi(s, "sku") ?? s).join(", "),
      active: state.status.length > 0,
      onClear: () => set({ status: [] }),
    },
  ];

  if (query.isPending) return <PageSkeleton variant="list" />;
  if (query.isError && !query.data) {
    return (
      <>
        <h1 className="sr-only">Quy cách</h1>
        <EmptyState
          icon={<XCircle className="size-8" />}
          title="Không tải được danh sách quy cách"
          description="Hãy thử tải lại hoặc kiểm tra kết nối máy chủ."
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>
              Thử lại
            </Button>
          }
        />
      </>
    );
  }

  const page = query.data;
  return (
    <div className="surface-soft">
      <h1 className="sr-only">Quy cách</h1>
      <ListToolbar
        search={state.q}
        onSearchChange={(value) => set({ q: value })}
        searchPlaceholder="Tìm theo SKU, tên quy cách, tên / mã sản phẩm…"
        summaryItems={summaryItems.filter((item) => item.active)}
        onResetAll={() => {
          filters.reset();
          filters.setSort("");
        }}
        resetDisabled={!filters.hasFilters && state.sort === ""}
        controlsIn="summary"
      />
      <DataTable
        data={rows}
        columns={withHeaderFilters(
          variantListColumns(open),
          variantListHeaderFilters(filters, rows, categoryOptions),
        )}
        rowKey={(row) => row.variantId}
        caption={`Hiển thị ${rows.length} quy cách`}
        onRowClick={open}
        stickyHeader
        pageSize={pageSize}
        serverPagination={{
          page: page.page,
          size: page.size,
          totalElements: page.totalElements,
          totalPages: page.totalPages,
          hasNext: page.hasNext,
          hasPrevious: page.hasPrevious,
          onPageChange: (next) => filters.setPage(next + 1),
          onPageSizeChange: (size) => {
            setPageSize(size);
            filters.setPage(1);
          },
        }}
        serverSorting={{
          key: sortKey,
          direction: sortDir === "desc" ? "desc" : "asc",
          onChange: (key, direction) => {
            if (SORTABLE_COLUMNS.some((c) => c === key)) filters.setSort(`${key},${direction}`);
          },
        }}
        emptyState={
          filters.hasFilters ? (
            <EmptyState
              className={EMPTY_CLASS}
              icon={<Package className="size-8" />}
              title="Không tìm thấy kết quả"
              description="Không quy cách nào khớp bộ lọc hiện tại."
              action={
                <Button type="button" variant="outline" size="sm" onClick={filters.reset}>
                  Bỏ bộ lọc
                </Button>
              }
            />
          ) : (
            <EmptyState
              className={EMPTY_CLASS}
              icon={<Package className="size-8" />}
              title="Chưa có quy cách"
              description="Quy cách được tạo trong trang của từng sản phẩm."
            />
          )
        }
      />
    </div>
  );
}
