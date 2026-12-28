"use client";

import { CUSTOMER_SKU_COLUMNS as C, CUSTOMER_SKU_PAGE_LABELS as L } from "@/constants";
import { formatDate } from "@/lib/format/date";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import {
  ListFilterSection,
  ListToolbar,
  type ListSummaryItem,
} from "@/components/shared/ListToolbar";

import { STATUS_OPTIONS, toggled } from "./customer-sku-header-filters";
import { CUSTOMER_SKU_COLUMN_ORDER, LOCKED_CUSTOMER_SKU_COLUMNS } from "./use-customer-sku-columns";

import type { ReactNode } from "react";
import type { CustomerSkuItem } from "../../types";
import type { CustomerSkuColumnsState } from "./use-customer-sku-columns";
import type { CustomerSkuFilters } from "./use-customer-sku-filters";

const H = L.columns;
const F = L.filter;
const DATA_COLUMNS = CUSTOMER_SKU_COLUMN_ORDER.filter((column) => column !== C.ACTIONS);
const day = (iso: string) => (iso ? formatDate(iso) : "");

/** Các viên đang bật dưới ô tìm: mỗi lọc một viên, bỏ riêng được. */
function summaryOf(
  { state, set }: CustomerSkuFilters,
  columns: CustomerSkuColumnsState,
  rows: readonly CustomerSkuItem[],
): ListSummaryItem[] {
  const chip = (label: string, value: ReactNode, active: boolean, onClear: () => void) => ({
    label,
    value,
    active,
    onClear,
  });
  const text = (key: "q" | "sku" | "name" | "product" | "sourceSku", label: string) =>
    chip(label, state[key], state[key] !== "", () => set({ [key]: "" }));
  const customer = rows.find((row) => row.ownerCustomerId === state.customerId);
  return [
    text("q", F.search),
    text("sku", H.sku),
    text("name", H.name),
    chip(
      H.customer,
      <CustomerName id={state.customerId} name={customer?.ownerCustomerName} link={false} />,
      state.customerId !== "",
      () => set({ customerId: "" }),
    ),
    chip(
      H.status,
      STATUS_OPTIONS.filter((o) => state.status.includes(o.value))
        .map((o) => o.label)
        .join(", "),
      state.status.length > 0,
      () => set({ status: [] }),
    ),
    // Mở từ trang sản phẩm: tên lấy từ dòng khớp, không có dòng nào thì chữ chung — không hiện id (B17b)
    chip(
      F.ofProduct,
      rows.find((row) => row.productId === state.productId)?.productName ?? F.selectedProduct,
      state.productId !== "",
      () => set({ productId: "" }),
    ),
    text("product", H.productName),
    text("sourceSku", H.sourceSku),
    chip(
      H.createdAt,
      F.range(day(state.createdFrom), day(state.createdTo)),
      state.createdFrom !== "" || state.createdTo !== "",
      () => set({ createdFrom: "", createdTo: "" }),
    ),
    chip(
      F.visibleColumns,
      `${columns.visible.length - 1}/${DATA_COLUMNS.length}`,
      columns.hasColumnConfig,
      columns.reset,
    ),
  ].filter((item) => item.active);
}

/** Hàng tìm kiếm và thanh cấu hình của danh sách SKU khách, cùng dáng trang Quy cách (backoffice-erp-ui A3). */
export function CustomerSkuListToolbar({
  filters,
  columns,
  rows,
  canPickCustomer,
}: {
  filters: CustomerSkuFilters;
  columns: CustomerSkuColumnsState;
  rows: readonly CustomerSkuItem[];
  canPickCustomer: boolean;
}) {
  const { state, set } = filters;
  return (
    <ListToolbar
      search={state.q}
      onSearchChange={(q) => set({ q })}
      searchPlaceholder={L.searchPlaceholder}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={state.status}
      onToggleStatus={(status) => set({ status: toggled(state.status, status) })}
      onClearStatuses={() => set({ status: [] })}
      hasStatusFilter={state.status.length > 0}
      filterPanel={
        canPickCustomer && (
          <ListFilterSection title={H.customer}>
            <CustomerPicker
              idPrefix="customer-sku-list"
              mode="filter"
              labelHidden
              value={state.customerId}
              onChange={(customerId) => set({ customerId })}
            />
          </ListFilterSection>
        )
      }
      hasPanelFilter={state.customerId !== ""}
      onClearPanelFilters={() => set({ customerId: "" })}
      columnOptions={DATA_COLUMNS.map((value) => ({ value, label: H[value] }))}
      selectedColumns={columns.visible}
      defaultColumns={[...CUSTOMER_SKU_COLUMN_ORDER]}
      lockedColumns={LOCKED_CUSTOMER_SKU_COLUMNS}
      visibleColumnCount={columns.visible.length - 1}
      onToggleColumn={columns.toggle}
      onResetColumns={columns.reset}
      hasColumnConfig={columns.hasColumnConfig}
      summaryItems={summaryOf(filters, columns, rows)}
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
