"use client";

import {
  PRODUCTION_LABELS,
  PRODUCTION_ORDER_COLUMNS as C,
  PRODUCTION_ORDER_STATUS_LABELS,
  PRODUCTION_ORDER_STATUSES,
} from "@/constants";

import { HeaderOptionFilter } from "@/components/shared/ColumnHeaderFilter";

import { withCurrent } from "../schedule/ScheduleHeaderFilters";

import type { ReactNode } from "react";
import type { ProductionOrderStatus } from "@/constants";
import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";
import type { ProductionOrderListState } from "./useProductionOrderListState";

const L = PRODUCTION_LABELS.order;
const S = PRODUCTION_LABELS.schedule;

// Docs 17 §5.3 (chốt lại 2026-11-20): `Pending Approval` chỉ còn trong lịch sử — lọc theo nó luôn rỗng
export const PRODUCTION_ORDER_STATUS_OPTIONS = PRODUCTION_ORDER_STATUSES.filter(
  (value) => value !== "PENDING_APPROVAL",
).map((value) => ({ value, label: PRODUCTION_ORDER_STATUS_LABELS[value] }));

const isStatus = (value: string | null): value is ProductionOrderStatus =>
  PRODUCTION_ORDER_STATUSES.some((status) => status === value);

/**
 * Lọc trên header (backoffice-erp-ui A5): trạng thái, đơn vị, kho nhận — BE nhận MỘT giá trị mỗi tham số nên chọn một.
 * Chung state URL với bảng "Bộ lọc" của thanh cấu hình. Đơn vị / kho chỉ có nút khi có lựa chọn (đọc được danh mục hoặc
 * URL đang lọc).
 */
export function productionOrderHeaderFilters(
  s: ProductionOrderListState,
  producers: HeaderFilterOption[],
  warehouses: HeaderFilterOption[],
): Partial<Record<string, ReactNode>> {
  const option = (
    label: string,
    values: HeaderFilterOption[],
    value: string | null,
    onChange: (next: string | null) => void,
  ) =>
    values.length > 0 && (
      <HeaderOptionFilter
        label={label}
        value={value}
        options={values}
        onChange={onChange}
        searchPlaceholder={S.optionSearch}
        emptyLabel={S.optionEmpty}
      />
    );
  return {
    [C.STATUS]: option(L.column.status, PRODUCTION_ORDER_STATUS_OPTIONS, s.status, (next) =>
      s.setStatus(isStatus(next) ? next : null),
    ),
    [C.PRODUCER]: option(
      L.column.producer,
      withCurrent(producers, s.producerId),
      s.producerId,
      s.setProducerId,
    ),
    [C.WAREHOUSE]: option(
      L.column.warehouse,
      withCurrent(warehouses, s.warehouseId),
      s.warehouseId,
      s.setWarehouseId,
    ),
  };
}
