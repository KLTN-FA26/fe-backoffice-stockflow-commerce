"use client";

import { parseAsBoolean, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import {
  DELIVERY_FAILURE_CASE_STATUSES,
  DELIVERY_FAILURE_LABELS,
  ORDER_DELIVERY_FAILURE_LABELS,
  ORDER_DELIVERY_FAILURE_REASONS,
} from "@/constants";
import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-order";
import { useColumnTextFilters } from "@/hooks/use-column-text-filters";

import { useResponsibleToMeFilter, useWorkProfile } from "@/components/backoffice/work-profiles";
import { ColumnFilterButton, HeaderOptionFilter } from "@/components/shared/ColumnHeaderFilter";

import { DELIVERY_FAILURE_FILTER_KEYS } from "../../list-filters";

import type { ReactNode } from "react";
import type { DeliveryFailureFilterKey } from "../../list-filters";
import type { DeliveryFailureColumn } from "./columns";

const L = DELIVERY_FAILURE_LABELS;
export type CaseStatus = (typeof DELIVERY_FAILURE_CASE_STATUSES)[number];
/** `ALL` = mọi trạng thái (không gửi `status`) — cần ghi rõ trên URL khi mặc định của hồ sơ là một trạng thái. */
const STATUS_FILTERS = [...DELIVERY_FAILURE_CASE_STATUSES, "ALL"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];
/**
 * Mặc định của hồ sơ Kinh doanh (KE-HOACH §2.4): `OPEN` — đúng ca chờ Sale quyết (D58: mọi hàng hoàn trừ LOST / DAMAGED,
 * kể cả hàng còn đang về), đúng tham số ô "Giao hàng cần quyết định". Hồ sơ khác xem màn như lịch sử: mọi trạng thái.
 */
const SALES_DEFAULT_STATUS: CaseStatus = "OPEN";

export const FILTER_LABELS: Record<DeliveryFailureFilterKey, string> = {
  dfOrder: L.columns.order,
  dfReceipt: L.columns.receipt,
  dfReason: L.columns.reason,
};
export const STATUS_OPTIONS = DELIVERY_FAILURE_CASE_STATUSES.map((value) => ({
  value,
  label: L.statusLabels[value],
}));
const REASON_OPTIONS = ORDER_DELIVERY_FAILURE_REASONS.map((value) => ({
  value,
  label: ORDER_DELIVERY_FAILURE_LABELS[value],
}));
export const reasonLabel = (code: string) =>
  REASON_OPTIONS.find((option) => option.value === code)?.label ?? code;

/**
 * Bộ lọc trên URL: `status`, `responsibleToMe`, `overdue` gửi BE nguyên tên và giá trị (`GET /orders/delivery-failures
 * ?status&responsibleToMe&overdue` — ô "Hàng hoàn quá hạn trả lời" mở `?status=OPEN&overdue=true`); ô tìm `q` + lọc cột
 * chạy ở FE trên mọi hồ sơ đã tải (BE trả cả danh sách, không phân trang).
 *
 * Mặc định theo hồ sơ công việc (`useResponsibleToMeFilter`): Kinh doanh mở `OPEN` + "Khách tôi phụ trách"; hồ sơ khác mở
 * mọi trạng thái, mọi khách. `overdue` mặc định tắt. Chưa biết hồ sơ → `ready=false`, chưa gọi BE.
 */
export function useDeliveryFailureFilters() {
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [overdue, setOverdue] = useQueryState("overdue", parseAsBoolean.withDefault(false));
  const { profile } = useWorkProfile();
  const defaultStatus: StatusFilter | undefined =
    profile === undefined ? undefined : profile === "sales" ? SALES_DEFAULT_STATUS : "ALL";
  const [urlStatus, setUrlStatus] = useQueryState("status", parseAsStringLiteral(STATUS_FILTERS));
  const statusFilter = urlStatus ?? defaultStatus;
  const status: CaseStatus | null =
    statusFilter === undefined || statusFilter === "ALL" ? null : statusFilter;
  const statusChanged = urlStatus !== null && urlStatus !== defaultStatus;
  const responsible = useResponsibleToMeFilter();
  const responsibleToMe = responsible.value === true;
  const columns = useColumnTextFilters(DELIVERY_FAILURE_FILTER_KEYS);
  const rowFilterActive = q.trim() !== "" || columns.active;
  return {
    q,
    setQ: (next: string) => void setQ(next || null),
    status,
    /** `null` = mọi trạng thái. Về đúng mặc định của hồ sơ thì bỏ khỏi URL. */
    setStatus: (next: CaseStatus | null) => {
      const value: StatusFilter = next ?? "ALL";
      void setUrlStatus(value === defaultStatus ? null : value);
    },
    statusChanged,
    overdue,
    /** Tắt thì bỏ khỏi URL (BE mặc định false). */
    setOverdue: (next: boolean) => void setOverdue(next || null),
    responsibleToMe,
    /** "Khách tôi phụ trách" lệch mặc định của hồ sơ. */
    responsibleToMeChanged: !responsible.isDefault,
    setResponsibleToMe: (next: boolean) => responsible.set(next),
    resetResponsibleToMe: () => responsible.reset(),
    /** Đã biết hồ sơ công việc (hoặc URL đã nói đủ) → gọi BE với đúng mặc định, không gọi "tất cả" rồi nháy. */
    ready: statusFilter !== undefined && responsible.value !== undefined,
    /** Tham số gửi BE — cùng bộ cho danh sách và số đếm (Q-6 / Q-7). */
    params: {
      status: status ?? undefined,
      responsibleToMe: responsibleToMe || undefined,
      overdue: overdue || undefined,
    },
    columns,
    rowFilterActive,
    active: rowFilterActive || statusChanged || overdue || !responsible.isDefault,
    clear: () => {
      void setQ(null);
      void setUrlStatus(null);
      void setOverdue(null);
      responsible.reset();
      columns.clear();
    },
  };
}
export type DeliveryFailureFilters = ReturnType<typeof useDeliveryFailureFilters>;

/** Nút lọc trên header cột Đơn hàng, Phiếu nhận hàng hoàn (gõ chữ) và Lý do (chọn một mã). */
const OVERDUE = "overdue";
export const OVERDUE_OPTIONS = [{ value: OVERDUE, label: L.list.overdueOnly }];
const MINE = "mine";
export const MINE_OPTIONS = [{ value: MINE, label: RESPONSIBLE_TO_ME_LABELS.label }];

export function deliveryFailureHeaderFilters(
  filters: DeliveryFailureFilters,
): Partial<Record<DeliveryFailureColumn, ReactNode>> {
  const { values, set } = filters.columns;
  const text = (key: "dfOrder" | "dfReceipt") => (
    <ColumnFilterButton
      label={FILTER_LABELS[key].toLocaleLowerCase("vi")}
      value={values[key]}
      placeholder={L.list.columnSearch(FILTER_LABELS[key])}
      onChange={(value) => set(key, value)}
    />
  );
  return {
    // Lọc hai trạng thái trên header cột Hạn trả lời — cùng state `overdue` (URL) với cột "Quá hạn" trong Bộ lọc
    due: (
      <HeaderOptionFilter
        label={L.columns.due.toLocaleLowerCase("vi")}
        value={filters.overdue ? OVERDUE : null}
        options={OVERDUE_OPTIONS}
        onChange={(value) => filters.setOverdue(value !== null)}
        searchPlaceholder={L.list.overdueSearch}
        emptyLabel={L.list.optionEmpty}
      />
    ),
    order: text("dfOrder"),
    receipt: text("dfReceipt"),
    reason: (
      <HeaderOptionFilter
        label={L.columns.reason.toLocaleLowerCase("vi")}
        value={values.dfReason || null}
        options={REASON_OPTIONS}
        onChange={(value) => set("dfReason", value ?? "")}
        searchPlaceholder={L.list.reasonSearch}
        emptyLabel={L.list.reasonEmpty}
      />
    ),
  };
}
