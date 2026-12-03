"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Package, XCircle } from "lucide-react";

import { ADMIN_ROUTES, PAGE_SIZE } from "@/constants";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { Button } from "@/components/ui/button";

import { useCategories, useProducts } from "../../queries";
import { useAllVariants } from "../../variant-queries";
import { useVariantListColumns } from "./use-variant-list-columns";
import { useVariantListFilters } from "./use-variant-list-filters";
import {
  SORTABLE_COLUMNS,
  variantListColumns,
  variantListHeaderFilters,
} from "./variant-list-columns";
import { VariantListToolbar } from "./VariantListToolbar";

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
  const columns = useVariantListColumns();
  // shortcut: mọi sản phẩm cho ô lọc lấy một trang tối đa 200 (BE Pages.MAX_PAGE_SIZE); quá 200 sản phẩm thì cần ô
  // tìm gọi BE (`q`) thay vì danh sách tải sẵn.
  const products = useProducts({ page: 0, size: 200, sort: "name,asc" });

  const rows = query.data?.items ?? [];
  const open = (row: VariantListItem) => router.push(ADMIN_ROUTES.variant(row.variantId));
  const categoryOptions = (categories.data?.items ?? [])
    .filter((c) => c.active !== false)
    .map((c) => ({ value: c.categoryId, label: c.name.vi }));
  const productOptions = (products.data?.items ?? []).map((p) => ({
    value: p.productId,
    label: p.code ? `${p.name} · ${p.code}` : p.name,
  }));
  const [sortKey = null, sortDir] = filters.state.sort ? filters.state.sort.split(",") : [];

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
      <VariantListToolbar
        filters={filters}
        columns={columns}
        rows={rows}
        productOptions={productOptions}
        categoryOptions={categoryOptions}
      />
      <DataTable
        data={rows}
        columns={withHeaderFilters(
          variantListColumns(open).filter((column) =>
            columns.visible.some((key) => key === column.key),
          ),
          variantListHeaderFilters(filters, rows, productOptions, categoryOptions),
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
