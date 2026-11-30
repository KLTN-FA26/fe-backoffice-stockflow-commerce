"use client";

import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import {
  DELIVERY_FAILURE_CASE_STATUSES,
  DELIVERY_FAILURE_LABELS,
  ORDER_DELIVERY_FAILURE_LABELS,
  ORDER_DELIVERY_FAILURE_REASONS,
} from "@/constants";
import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-order";
import { useColumnTextFilters } from "@/hooks/use-column-text-filters";
import { columnSummaryItem, columnToolbarProps } from "@/hooks/use-column-visibility";

import { useResponsibleToMeFilter, useWorkProfile } from "@/components/backoffice/work-profiles";

import { ColumnFilterButton, HeaderOptionFilter } from "@/components/shared/ColumnHeaderFilter";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { Checkbox } from "@/components/ui/checkbox";

import { DELIVERY_FAILURE_FILTER_KEYS } from "../../list-filters";

import { DELIVERY_FAILURE_COLUMN_LABELS, DELIVERY_FAILURE_COLUMNS } from "./columns";

import type { ColumnVisibility } from "@/hooks/use-column-visibility";
import type { ReactNode } from "react";
import type { DeliveryFailureFilterKey } from "../../list-filters";
import type { DeliveryFailureColumn } from "./columns";

const L = DELIVERY_FAILURE_LABELS;
type CaseStatus = (typeof DELIVERY_FAILURE_CASE_STATUSES)[number];
/** `ALL` = mọi trạng thái (không gửi `status`) — cần ghi rõ trên URL khi mặc định của hồ sơ là một trạng thái. */
const STATUS_FILTERS = [...DELIVERY_FAILURE_CASE_STATUSES, "ALL"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];
/**
 * Mặc định của hồ sơ Kinh doanh (KE-HOACH §2.4 "Giao thất bại … mặc định chưa xử lý"): `OPEN` — đúng hồ sơ chờ Sale quyết
 * (BE: "status=OPEN is what waits for Sales"), đúng tham số ô "Giao hàng cần quyết định" đếm. Hồ sơ khác (kho, kế toán,
 * quản lý) xem màn như lịch sử: mọi trạng thái.
 */
const SALES_DEFAULT_STATUS: CaseStatus = "OPEN";

const FILTER_LABELS: Record<DeliveryFailureFilterKey, string> = {
  dfOrder: L.columns.order,
  dfReceipt: L.columns.receipt,
  dfReason: L.columns.reason,
};
const STATUS_OPTIONS = DELIVERY_FAILURE_CASE_STATUSES.map((value) => ({
  value,
  label: L.statusLabels[value],
}));
const REASON_OPTIONS = ORDER_DELIVERY_FAILURE_REASONS.map((value) => ({
  value,
  label: ORDER_DELIVERY_FAILURE_LABELS[value],
}));
const reasonLabel = (code: string) =>
  REASON_OPTIONS.find((option) => option.value === code)?.label ?? code;

/**
 * Bộ lọc trên URL: `status`, `responsibleToMe` gửi BE nguyên tên và giá trị (`GET /orders/delivery-failures?status
 * &responsibleToMe`, §C-Q Q-6 — ô "Việc của bạn" mở `?status=OPEN&responsibleToMe=true`); ô tìm `q` + lọc cột chạy ở FE
 * trên mọi hồ sơ đã tải (BE trả cả danh sách, không phân trang).
 *
 * Mặc định theo hồ sơ công việc, như mọi danh sách của Sale (hook chung `useResponsibleToMeFilter`): hồ sơ Kinh doanh mở
 * "chưa xử lý" (`OPEN`) và "Khách tôi phụ trách" — đúng bộ tham số của ô việc; hồ sơ khác mở mọi trạng thái, mọi khách.
 * Mặc định không tính là bộ lọc ("Đặt lại" trả về nó). Chưa biết hồ sơ → `ready=false`, chưa gọi BE.
 */
export function useDeliveryFailureFilters() {
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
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
    responsibleToMe,
    /** "Khách tôi phụ trách" lệch mặc định của hồ sơ. */
    responsibleToMeChanged: !responsible.isDefault,
    setResponsibleToMe: (next: boolean) => responsible.set(next),
    resetResponsibleToMe: () => responsible.reset(),
    /** Đã biết hồ sơ công việc (hoặc URL đã nói đủ) → gọi BE với đúng mặc định, không gọi "tất cả" rồi nháy. */
    ready: statusFilter !== undefined && responsible.value !== undefined,
    /** Tham số gửi BE — cùng bộ cho danh sách và số đếm (Q-6 / Q-7). */
    params: { status: status ?? undefined, responsibleToMe: responsibleToMe || undefined },
    columns,
    rowFilterActive,
    active: rowFilterActive || statusChanged || !responsible.isDefault,
    clear: () => {
      void setQ(null);
      void setUrlStatus(null);
      responsible.reset();
      columns.clear();
    },
  };
}
export type DeliveryFailureFilters = ReturnType<typeof useDeliveryFailureFilters>;

/** Nút lọc trên header cột Đơn hàng, Phiếu nhận hàng hoàn (gõ chữ) và Lý do (chọn một mã). */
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

/** Toolbar kiểu Vercel: ô tìm, hàng chip (Bộ lọc trạng thái, Ẩn hiện cột, chip cấu hình), Đặt lại. */
export function DeliveryFailureToolbar({
  filters,
  columns,
}: {
  filters: DeliveryFailureFilters;
  columns: ColumnVisibility<DeliveryFailureColumn>;
}) {
  return (
    <ListToolbar<CaseStatus, never, DeliveryFailureColumn>
      {...columnToolbarProps(columns, DELIVERY_FAILURE_COLUMN_LABELS, DELIVERY_FAILURE_COLUMNS)}
      controlsIn="summary"
      search={filters.q}
      onSearchChange={filters.setQ}
      searchPlaceholder={L.list.search}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={filters.status ? [filters.status] : []}
      // BE nhận MỘT trạng thái: tick là chọn một, tick lại = "Tất cả"
      onToggleStatus={(value) => filters.setStatus(filters.status === value ? null : value)}
      onClearStatuses={() => filters.setStatus(null)}
      hasStatusFilter={filters.status !== null}
      facets={
        <label className="flex items-center gap-2 text-xs" title={RESPONSIBLE_TO_ME_LABELS.hint}>
          <Checkbox
            checked={filters.responsibleToMe}
            onCheckedChange={(checked) => filters.setResponsibleToMe(checked === true)}
          />
          {RESPONSIBLE_TO_ME_LABELS.label}
        </label>
      }
      summaryItems={[
        {
          label: L.list.statusFilter,
          value: filters.status ? L.statusLabels[filters.status] : L.list.statusAll,
          active: filters.statusChanged,
          onClear: () => filters.setStatus(null),
        },
        {
          label: RESPONSIBLE_TO_ME_LABELS.chip,
          value: filters.responsibleToMe
            ? RESPONSIBLE_TO_ME_LABELS.chipValue
            : RESPONSIBLE_TO_ME_LABELS.allValue,
          active: filters.responsibleToMeChanged,
          onClear: filters.resetResponsibleToMe,
        },
        filters.columns.summaryItem(FILTER_LABELS, { dfReason: reasonLabel }),
        columnSummaryItem(columns),
      ]}
      onResetAll={() => {
        filters.clear();
        columns.reset();
      }}
      resetDisabled={!filters.active && !columns.hasColumnConfig}
    />
  );
}
