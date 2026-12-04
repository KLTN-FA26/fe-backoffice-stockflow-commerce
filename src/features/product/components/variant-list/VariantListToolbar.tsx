"use client";

import { VARIANT_LIST_COLUMNS as C } from "@/constants";
import { statusLabelVi } from "@/lib/status-map";
import {
  ListFilterColumn,
  ListToolbar,
  type ListSummaryItem,
} from "@/components/shared/ListToolbar";

import { VARIANT_STATUSES } from "../../variant-schemas";
import {
  LOCKED_VARIANT_LIST_COLUMNS,
  VARIANT_LIST_COLUMN_ORDER,
  type VariantListColumn,
  type VariantListColumnsState,
} from "./use-variant-list-columns";

import type { VariantListItem } from "../../variant-list-schemas";
import type { useVariantListFilters } from "./use-variant-list-filters";

const ALL = "all";

const COLUMN_LABELS: Record<VariantListColumn, string> = {
  [C.SKU]: "Mã SKU",
  [C.NAME]: "Tên quy cách",
  [C.PRODUCT]: "Sản phẩm",
  [C.CATEGORY]: "Danh mục",
  [C.STATUS]: "Trạng thái",
  [C.ACTIONS]: "Thao tác",
};

const STATUS_OPTIONS = VARIANT_STATUSES.map((value) => ({
  value,
  label: statusLabelVi(value, "sku") ?? value,
}));

/**
 * Hàng tìm kiếm + thanh cấu hình kiểu Vercel của danh sách quy cách, cùng dáng trang Sản phẩm (backoffice-erp-ui A3):
 * "Bộ lọc" (Trạng thái, Sản phẩm, Danh mục — cùng khoá URL với lọc trên header cột) và "Ẩn hiện cột" (`usePageConfig`).
 */
export function VariantListToolbar({
  filters,
  columns,
  rows,
  productOptions,
  categoryOptions,
}: {
  filters: ReturnType<typeof useVariantListFilters>;
  columns: VariantListColumnsState;
  rows: readonly VariantListItem[];
  productOptions: readonly { value: string; label: string }[];
  categoryOptions: readonly { value: string; label: string }[];
}) {
  const { state, set } = filters;
  const dataColumns = VARIANT_LIST_COLUMN_ORDER.filter((c) => c !== C.ACTIONS);
  const visibleDataCount = columns.visible.filter((c) => c !== C.ACTIONS).length;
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
      value:
        productOptions.find((p) => p.value === state.product)?.label ??
        rows.find((r) => r.productId === state.product)?.productName ??
        state.product,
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
    {
      label: "Cột hiển thị",
      value: `${visibleDataCount}/${dataColumns.length}`,
      active: columns.hasColumnConfig,
      onClear: columns.reset,
    },
  ];
  const currentCategory = state.category ?? ALL;
  const currentProduct = state.product ?? ALL;

  return (
    <ListToolbar
      search={state.q}
      onSearchChange={(value) => set({ q: value })}
      searchPlaceholder="Tìm theo SKU, tên quy cách, tên / mã sản phẩm…"
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={state.status}
      onToggleStatus={(status) =>
        set({
          status: state.status.includes(status)
            ? state.status.filter((s) => s !== status)
            : [...state.status, status],
        })
      }
      onClearStatuses={() => set({ status: [] })}
      hasStatusFilter={state.status.length > 0}
      filterPanel={
        <>
          <ListFilterColumn
            title="Sản phẩm"
            searchPlaceholder="Tìm sản phẩm..."
            emptyText="Không có sản phẩm phù hợp."
            options={[{ value: ALL, label: "Tất cả" }, ...productOptions]}
            isChecked={(option) => option === currentProduct}
            onSelect={(option) =>
              set({ product: option === ALL || option === currentProduct ? null : option })
            }
          />
          <ListFilterColumn
            title="Danh mục"
            searchPlaceholder="Tìm danh mục..."
            emptyText="Không có danh mục phù hợp."
            options={[{ value: ALL, label: "Tất cả" }, ...categoryOptions]}
            isChecked={(option) => option === currentCategory}
            onSelect={(option) =>
              set({ category: option === ALL || option === currentCategory ? null : option })
            }
          />
        </>
      }
      hasPanelFilter={state.category !== null || state.product !== null}
      onClearPanelFilters={() => set({ category: null, product: null })}
      columnOptions={dataColumns.map((value) => ({ value, label: COLUMN_LABELS[value] }))}
      selectedColumns={columns.visible}
      defaultColumns={[...VARIANT_LIST_COLUMN_ORDER]}
      lockedColumns={LOCKED_VARIANT_LIST_COLUMNS}
      visibleColumnCount={visibleDataCount}
      onToggleColumn={columns.toggle}
      onResetColumns={columns.reset}
      hasColumnConfig={columns.hasColumnConfig}
      summaryItems={summaryItems.filter((item) => item.active)}
      onResetAll={() => {
        filters.reset();
        filters.setSort("");
        columns.reset();
      }}
      resetDisabled={!filters.hasFilters && state.sort === "" && !columns.hasColumnConfig}
      controlsIn="summary"
    />
  );
}
