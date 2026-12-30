"use client";

import {
  CUSTOMER_SKU_COLUMNS as C,
  CUSTOMER_SKU_LABELS,
  CUSTOMER_SKU_PAGE_LABELS as L,
  CUSTOMER_SKU_STATUSES,
} from "@/constants";
import { statusLabelVi } from "@/lib/status-map";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import {
  ColumnFilterButton,
  HeaderDateRangeFilter,
  HeaderFilterPopover,
  HeaderMultiOptionFilter,
} from "@/components/shared/ColumnHeaderFilter";

import type { ReactNode } from "react";
import type { CustomerSkuStatus } from "@/constants";
import type { CustomerSkuFilters } from "./use-customer-sku-filters";

export const STATUS_OPTIONS = CUSTOMER_SKU_STATUSES.map((value) => ({
  value,
  label: statusLabelVi(value, "sku") ?? value,
}));

export const toggled = (current: readonly CustomerSkuStatus[], value: CustomerSkuStatus) =>
  current.includes(value) ? current.filter((s) => s !== value) : [...current, value];

/**
 * Lọc trên header từng cột, mỗi lọc một khoá URL và một tham số BE. Lọc khách chọn từ danh bạ nên chỉ có với người đọc
 * được khách (`canPickCustomer`); Điều phối không có quyền đó.
 */
export function customerSkuHeaderFilters(
  { state, set }: CustomerSkuFilters,
  canPickCustomer: boolean,
): Partial<Record<string, ReactNode>> {
  const text = (key: "sku" | "name" | "product" | "sourceSku", label: string) => (
    <ColumnFilterButton
      label={label}
      value={state[key]}
      placeholder={L.filter[key]}
      onChange={(value) => set({ [key]: value })}
    />
  );
  return {
    [C.SKU]: text("sku", L.columns.sku),
    [C.NAME]: text("name", L.columns.name),
    [C.PRODUCT]: text("product", L.columns.productName),
    [C.SOURCE]: text("sourceSku", L.columns.sourceSku),
    ...(canPickCustomer && {
      [C.CUSTOMER]: (
        <HeaderFilterPopover
          label={L.columns.customer}
          active={state.customerId !== ""}
          onClear={() => set({ customerId: "" })}
          className="w-80"
        >
          <div className="px-1 pt-1">
            <CustomerPicker
              idPrefix="customer-sku-header"
              mode="filter"
              labelHidden
              value={state.customerId}
              onChange={(customerId) => set({ customerId })}
            />
          </div>
        </HeaderFilterPopover>
      ),
    }),
    [C.STATUS]: (
      <HeaderMultiOptionFilter
        label={L.columns.status}
        values={state.status}
        options={STATUS_OPTIONS}
        onToggle={(value) => {
          const status = CUSTOMER_SKU_STATUSES.find((s) => s === value);
          if (status) set({ status: toggled(state.status, status) });
        }}
        onClear={() => set({ status: [] })}
        searchPlaceholder={CUSTOMER_SKU_LABELS.searchStatus}
        emptyLabel={CUSTOMER_SKU_LABELS.noStatus}
      />
    ),
    [C.CREATED_AT]: (
      <HeaderDateRangeFilter
        label={L.columns.createdAt}
        from={state.createdFrom}
        to={state.createdTo}
        onChange={({ from, to }) => set({ createdFrom: from, createdTo: to })}
        quickKind="past"
      />
    ),
  };
}
