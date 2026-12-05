"use client";

import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { CANCELLATION_REQUEST_STATUSES } from "@/constants";
import { useColumnTextFilters } from "@/hooks/use-column-text-filters";
import { useResponsibleToMeFilter } from "@/components/backoffice/work-profiles";

import { CANCELLATION_FILTER_KEYS } from "../../list-filters";

export type RequestStatus = (typeof CANCELLATION_REQUEST_STATUSES)[number];
const STATUS_FILTERS = [...CANCELLATION_REQUEST_STATUSES, "ALL"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];
/**
 * Mặc định: "Tất cả" — mọi danh sách mở ở Tất cả, yêu cầu vừa thao tác ở trên cùng (owner WF04). "Đang chờ" (docs 17 §4.8
 * bước 28, hàng đợi cần Sale quyết) là một lọc bấm chọn.
 */
export const DEFAULT_REQUEST_STATUS: StatusFilter = "ALL";

/**
 * Bộ lọc trên URL (nuqs) của trang yêu cầu huỷ — tên và giá trị trùng tham số BE (ô "Việc của bạn" mở
 * `?status=PENDING&responsibleToMe=true`):
 * - `status` → BE (`GET /orders/cancellation-requests?status`, MỘT giá trị; `ALL` = không gửi). Mặc định ALL.
 * - `responsibleToMe`, `customerId` → BE (§C-Q Q-5). `responsibleToMe` mặc định TẮT cả ở hồ sơ Kinh doanh (owner WF04:
 *   trang mở ra thấy tất cả; tùy chọn riêng của trang, không đổi mặc định của các trang khác); bật là một lọc, "Đặt lại"
 *   trả về tắt.
 * - `q` + lọc header cột → BE không có tham số tìm: chỉ xét trang đang xem, không gọi lại API.
 * Đổi bộ lọc BE → về trang đầu.
 */
export function useCancellationFilters() {
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [statusFilter, setStatusFilter] = useQueryState(
    "status",
    parseAsStringLiteral(STATUS_FILTERS).withDefault(DEFAULT_REQUEST_STATUS),
  );
  const responsible = useResponsibleToMeFilter({ defaultForSales: false });
  const responsibleToMe = responsible.value === true;
  const [customerId, setCustomerId] = useQueryState("customerId", parseAsString.withDefault(""));
  const [, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const columns = useColumnTextFilters(CANCELLATION_FILTER_KEYS);
  const statusChanged = statusFilter !== DEFAULT_REQUEST_STATUS;
  const rowFilterActive = q.trim() !== "" || columns.active;
  /** Bộ lọc BE ngoài trạng thái đang bật ("Khách tôi phụ trách" ở mặc định của trang không tính). */
  const scopeActive = !responsible.isDefault || customerId !== "";
  return {
    q,
    setQ: (next: string) => void setQ(next || null),
    statusFilter,
    /** Tham số gửi BE; `undefined` = mọi trạng thái. */
    status: statusFilter === "ALL" ? undefined : statusFilter,
    statusChanged,
    /** Cột Trạng thái hiện trừ khi chỉ xem yêu cầu đang chờ (cả hàng chung một trạng thái). */
    showStatusColumn: statusFilter !== "PENDING",
    setStatus: (next: StatusFilter) => {
      void setStatusFilter(next === DEFAULT_REQUEST_STATUS ? null : next);
      void setPage(null);
    },
    responsibleToMe,
    /** "Khách tôi phụ trách" lệch mặc định của hồ sơ. */
    responsibleToMeChanged: !responsible.isDefault,
    setResponsibleToMe: (next: boolean) => {
      responsible.set(next);
      void setPage(null);
    },
    resetResponsibleToMe: () => {
      responsible.reset();
      void setPage(null);
    },
    /** Hồ sơ công việc đã biết (hoặc URL đã nói) → gọi BE được với đúng mặc định, không tải "tất cả" rồi nháy. */
    ready: responsible.value !== undefined,
    customerId,
    setCustomerId: (next: string) => {
      void setCustomerId(next || null);
      void setPage(null);
    },
    /** Tham số phạm vi gửi BE (Q-5). */
    scope: {
      responsibleToMe: responsibleToMe || undefined,
      customerId: customerId || undefined,
    },
    scopeActive,
    columns,
    rowFilterActive,
    active: rowFilterActive || statusChanged || scopeActive,
    clear: () => {
      void setQ(null);
      void setStatusFilter(null);
      // Về mặc định của trang: "Khách tôi phụ trách" tắt
      responsible.reset();
      void setCustomerId(null);
      void setPage(null);
      columns.clear();
    },
  };
}
export type CancellationFilters = ReturnType<typeof useCancellationFilters>;
