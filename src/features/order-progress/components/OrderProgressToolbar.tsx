"use client";

import { CUSTOMER_PERMISSIONS, ORDER_PERMISSIONS } from "@/constants";
import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-order";
import { ORDER_PROGRESS_LABELS as L } from "@/constants/labels-order-progress";
import { usePermissionChecker } from "@/lib/auth";

import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { OrderPicker } from "@/components/backoffice/OrderPicker";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { Checkbox } from "@/components/ui/checkbox";

import type { OrderProgressFilters } from "../filters";

/**
 * Toolbar của "Tiến độ đơn của khách": BE không có tham số tìm chữ → không có ô tìm (lọc chữ chỉ thấy trang đang tải sẽ
 * gây hiểu sai). Bộ lọc: "Khách tôi phụ trách", khách, đơn bán — đều là tham số BE; ô chọn khách / đơn chỉ hiện khi người
 * xem đọc được danh mục đó (UI-only, BE kiểm lại), tham số đến từ link vẫn được gửi và có chip để bỏ.
 */
export function OrderProgressToolbar({ filters }: { filters: OrderProgressFilters }) {
  const can = usePermissionChecker();
  return (
    <ListToolbar<never, never, never>
      facets={
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex items-center gap-2 text-xs" title={RESPONSIBLE_TO_ME_LABELS.hint}>
            <Checkbox
              checked={filters.responsibleToMe}
              onCheckedChange={(checked) => filters.setResponsibleToMe(checked === true)}
            />
            {RESPONSIBLE_TO_ME_LABELS.label}
          </label>
          {can(CUSTOMER_PERMISSIONS.read) && (
            <div className="w-full sm:w-72">
              <CustomerPicker
                mode="filter"
                idPrefix="order-progress-customer"
                value={filters.customerId}
                onChange={filters.setCustomerId}
              />
            </div>
          )}
          {can(ORDER_PERMISSIONS.read) && (
            <OrderPicker
              id="order-progress-order"
              label={L.filters.order}
              placeholder={L.filters.orderPlaceholder}
              onSelect={(order) => filters.setSalesOrderId(order.orderId)}
            />
          )}
        </div>
      }
      summaryItems={[
        {
          label: RESPONSIBLE_TO_ME_LABELS.chip,
          value: filters.responsibleToMe
            ? RESPONSIBLE_TO_ME_LABELS.chipValue
            : RESPONSIBLE_TO_ME_LABELS.allValue,
          // Mặc định của hồ sơ không phải bộ lọc; bỏ chip = về mặc định
          active: filters.responsibleToMeChanged,
          onClear: filters.resetResponsibleToMe,
        },
        {
          label: L.filters.customer,
          value: L.filters.customerPicked,
          active: filters.customerId !== "",
          onClear: () => filters.setCustomerId(""),
        },
        {
          label: L.filters.order,
          value: L.filters.orderPicked,
          active: filters.salesOrderId !== "",
          onClear: () => filters.setSalesOrderId(""),
        },
      ]}
      onResetAll={filters.reset}
      resetDisabled={!filters.hasFilters}
    />
  );
}
