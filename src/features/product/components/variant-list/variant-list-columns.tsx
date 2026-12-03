"use client";

import { Eye, Package } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { statusLabelVi } from "@/lib/status-map";
import { codeCell, statusCell, textCell } from "@/components/shared/column-helpers";
import {
  ColumnFilterButton,
  HeaderMultiOptionFilter,
  HeaderOptionFilter,
} from "@/components/shared/ColumnHeaderFilter";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { VARIANT_STATUSES } from "../../variant-schemas";

import type { ReactNode } from "react";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";
import type { VariantListItem } from "../../variant-list-schemas";
import type { useVariantListFilters } from "./use-variant-list-filters";

/** Cột BE sắp xếp được (`VariantListingService.SORT`) — các cột khác không gắn sort. */
export const SORTABLE_COLUMNS = ["sku", "name", "status"] as const;

export const VARIANT_STATUS_OPTIONS: HeaderFilterOption[] = VARIANT_STATUSES.map((value) => ({
  value,
  label: statusLabelVi(value, "sku") ?? value,
}));

const productLabel = (row: VariantListItem) => row.productName ?? row.productCode ?? "—";

export function variantListColumns(
  onOpen: (row: VariantListItem) => void,
): ColumnDef<VariantListItem>[] {
  return [
    codeCell<VariantListItem>("sku", "Mã SKU", (row) => row.sku, {
      sortable: true,
      onClick: onOpen,
    }),
    textCell<VariantListItem>(
      "name",
      "Tên quy cách",
      (row) => (row.defaultVariant ? `${row.name} · mặc định` : row.name),
      { sortable: true },
    ),
    textCell<VariantListItem>("product", "Sản phẩm", productLabel),
    textCell<VariantListItem>("category", "Danh mục", (row) => row.categoryName ?? "—", {
      color: "secondary",
    }),
    statusCell<VariantListItem>("status", "Trạng thái", (row) => row.status, "sku", {
      sortable: true,
      withIcon: true,
    }),
    rowActionsColumn<VariantListItem>((row) => ({
      label: `Thao tác quy cách ${row.sku}`,
      actions: [
        {
          label: "Xem chi tiết",
          icon: Eye,
          href: ADMIN_ROUTES.variant(row.variantId),
        },
        { label: "Xem sản phẩm", icon: Package, href: ADMIN_ROUTES.products.detail(row.productId) },
      ],
    })),
  ];
}

/**
 * Lọc trên header từng cột — mỗi lọc ghi một khoá URL và một tham số BE `GET /variants`: SKU → `sku`, Tên → `q`
 * (BE tìm chung SKU / tên / sản phẩm), Sản phẩm → `productId` (chọn một sản phẩm, giữ lựa chọn hiện tại), Danh mục → `categoryId`, Trạng thái → `status` (chọn nhiều).
 */
export function variantListHeaderFilters(
  filters: ReturnType<typeof useVariantListFilters>,
  rows: readonly VariantListItem[],
  productOptions: readonly HeaderFilterOption[],
  categoryOptions: readonly HeaderFilterOption[],
): Partial<Record<string, ReactNode>> {
  const { state, set } = filters;
  // Mọi sản phẩm (`GET /products`); chưa tải xong thì các sản phẩm đang thấy trên trang.
  const products = new Map(
    productOptions.length > 0
      ? productOptions.map((o) => [o.value, o.label] as const)
      : rows.map((row) => [row.productId, productLabel(row)] as const),
  );
  if (state.product && !products.has(state.product))
    products.set(state.product, state.product.slice(0, 8));
  return {
    sku: (
      <ColumnFilterButton
        label="mã SKU"
        value={state.sku}
        placeholder="Tìm theo mã SKU…"
        onChange={(value) => set({ sku: value })}
      />
    ),
    name: (
      <ColumnFilterButton
        label="tên quy cách"
        value={state.q}
        placeholder="Tìm theo tên, SKU, sản phẩm…"
        onChange={(value) => set({ q: value })}
      />
    ),
    product: (
      <HeaderOptionFilter
        label="sản phẩm"
        value={state.product}
        options={[...products].map(([value, label]) => ({ value, label }))}
        onChange={(value) => set({ product: value })}
        searchPlaceholder="Tìm sản phẩm…"
        emptyLabel="Không có sản phẩm"
      />
    ),
    category: (
      <HeaderOptionFilter
        label="danh mục"
        value={state.category}
        options={categoryOptions}
        onChange={(value) => set({ category: value })}
        searchPlaceholder="Tìm danh mục…"
        emptyLabel="Không có danh mục"
      />
    ),
    status: (
      <HeaderMultiOptionFilter
        label="trạng thái"
        values={state.status}
        options={VARIANT_STATUS_OPTIONS}
        onToggle={(value) => {
          const status = VARIANT_STATUSES.find((s) => s === value);
          if (!status) return;
          set({
            status: state.status.includes(status)
              ? state.status.filter((s) => s !== status)
              : [...state.status, status],
          });
        }}
        onClear={() => set({ status: [] })}
        searchPlaceholder="Tìm trạng thái…"
        emptyLabel="Không có trạng thái"
      />
    ),
  };
}
