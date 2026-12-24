"use client";

import { CUSTOMER_PERMISSIONS, ORDER_PERMISSIONS } from "@/constants";
import {
  ORDER_PROGRESS_COLUMNS as C,
  ORDER_PROGRESS_LABELS as L,
} from "@/constants/labels-order-progress";

import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { OrderPicker } from "@/components/backoffice/OrderPicker";
import { HeaderFilterPopover } from "@/components/shared/ColumnHeaderFilter";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth";
import type { OrderProgressFilters } from "../filters";

/**
 * Lọc trên header cột (backoffice-erp-ui A5) — tham số BE `customerId`, `salesOrderId`, cùng khoá URL với chip. Ô chọn
 * khách / đơn chỉ có khi người xem đọc được danh mục đó (UI-only, BE kiểm lại); tham số đến từ link vẫn có chip để bỏ.
 */
export function progressHeaderFilters(
  filters: OrderProgressFilters,
  can: (code: PermissionCode) => boolean,
): Partial<Record<string, ReactNode>> {
  return {
    [C.CUSTOMER]: can(CUSTOMER_PERMISSIONS.read) && (
      <HeaderFilterPopover
        label={L.columns.customer.toLocaleLowerCase("vi")}
        active={filters.customerId !== ""}
        onClear={() => filters.setCustomerId("")}
        className="w-80"
      >
        <div className="px-1 pt-1">
          <CustomerPicker
            mode="filter"
            labelHidden
            idPrefix="order-progress-customer"
            value={filters.customerId}
            onChange={filters.setCustomerId}
          />
        </div>
      </HeaderFilterPopover>
    ),
    [C.ORDER]: can(ORDER_PERMISSIONS.read) && (
      <HeaderFilterPopover
        label={L.columns.order.toLocaleLowerCase("vi")}
        active={filters.salesOrderId !== ""}
        onClear={() => filters.setSalesOrderId("")}
        className="w-80"
      >
        <div className="px-1 pt-1">
          <OrderPicker
            id="order-progress-order"
            label={L.filters.order}
            placeholder={L.filters.orderPlaceholder}
            onSelect={(order) => filters.setSalesOrderId(order.orderId)}
          />
        </div>
      </HeaderFilterPopover>
    ),
  };
}
