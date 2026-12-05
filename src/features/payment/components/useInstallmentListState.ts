"use client";

import { parseAsBoolean, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import {
  INSTALLMENT_FILTER_STATUSES,
  INSTALLMENT_MILESTONES,
  PAYMENT_STORAGE_KEYS,
} from "@/constants/payment";

import { useDebouncedValue } from "@/hooks/use-debounced-value";

import { useResponsibleToMeFilter } from "@/components/backoffice/work-profiles";

import { useInstallments } from "../queries";
import { usePagedList } from "@/hooks/use-paged-list";

import { INSTALLMENT_SORTABLE } from "./installment-columns";

/**
 * Trạng thái danh sách đợt thanh toán — mọi bộ lọc trên URL (nuqs): trạng thái, mốc, "đã đến mốc",
 * hạn trả trước ngày, khách, đơn. BE nhận MỘT trạng thái / mốc (docs 15 §4.1, §5.1).
 *
 * Mở lần đầu (không có gì trên URL) là TẤT CẢ các đợt, mới đổi trước (WF02, chủ sở hữu chốt): không chọn sẵn "Công nợ phải
 * thu" (`owing=true`) hay "Khách của tôi". "Công nợ phải thu" là nút lọc nhanh bật / tắt; ô số đếm đầu trang và liên kết
 * từ Việc của bạn mở danh sách bằng đúng `owing=true` trên URL.
 */
export function useInstallmentListState(canRead: boolean) {
  const paged = usePagedList(PAYMENT_STORAGE_KEYS.installmentsConfig, INSTALLMENT_SORTABLE);
  const [status, setStatus] = useQueryState(
    "status",
    parseAsStringLiteral(INSTALLMENT_FILTER_STATUSES),
  );
  const [milestone, setMilestone] = useQueryState(
    "milestone",
    parseAsStringLiteral(INSTALLMENT_MILESTONES),
  );
  const [owing, setOwing] = useQueryState("owing", parseAsBoolean);
  const [search, setSearch] = useQueryState("search", parseAsString.withDefault(""));
  const debouncedSearch = useDebouncedValue(search, 300);
  const [reached, setReached] = useQueryState("reached", parseAsBoolean);
  const [overdue, setOverdue] = useQueryState("overdue", parseAsBoolean);
  const [dueBefore, setDueBefore] = useQueryState("dueBefore", parseAsString.withDefault(""));
  const [customerId, setCustomerId] = useQueryState("customerId", parseAsString.withDefault(""));
  const [orderId, setOrderId] = useQueryState("orderId", parseAsString.withDefault(""));

  // Q-9: "Khách của tôi" — trang này mở ra thấy tất cả, kể cả hồ sơ Kinh doanh (WF02): chỉ bật khi URL nói
  const mine = useResponsibleToMeFilter({ defaultForSales: false });

  /** Đang xem đúng công nợ phải thu (BE-5 `owing=true`): chỉ khi URL nói. */
  const receivablesOn = owing === true;

  const query = useInstallments(
    {
      page: paged.apiPage,
      size: paged.pageSize,
      sort: paged.apiSort,
      status: status ?? undefined,
      milestone: milestone ?? undefined,
      reached: reached ?? undefined,
      owing: receivablesOn ? true : undefined,
      search: debouncedSearch.trim() || undefined,
      overdue: overdue ?? undefined,
      dueBefore: dueBefore || undefined,
      customerId: customerId || undefined,
      orderId: orderId || undefined,
      responsibleToMe: mine.value || undefined,
    },
    { enabled: canRead && mine.value !== undefined },
  );

  /** Bộ lọc người dùng chọn (ngoài nút "Công nợ phải thu"). */
  const narrowed =
    !!status ||
    !!milestone ||
    reached !== null ||
    !!search.trim() ||
    overdue !== null ||
    !!dueBefore ||
    !!customerId ||
    !!orderId ||
    !mine.isDefault;
  /** Đang thu hẹp danh sách, kể cả "Công nợ phải thu". */
  const hasFilters = narrowed || receivablesOn;
  /**
   * "Đã giao, chưa thu" (HOP-DONG-API-2 §C6, E-BO8): đúng `milestone=AFTER_DELIVERY&owing=true` trên URL — hai bộ lọc có
   * sẵn của `GET /installments`, không phải tham số mới.
   */
  const deliveredNotCollected = milestone === "AFTER_DELIVERY" && owing === true;
  /** Khác cấu hình mặc định (để bật "Đặt lại"): có bộ lọc nào đó, kể cả "Công nợ phải thu". */
  const changedFromDefault = hasFilters;

  /** Đổi bộ lọc → về trang 1. */
  const filter =
    <T>(setter: (value: T) => unknown) =>
    (value: T) => {
      void setter(value);
      paged.resetPage();
    };

  const clear = () => {
    void setStatus(null);
    void setMilestone(null);
    void setReached(null);
    void setSearch("");
    void setOverdue(null);
    void setDueBefore("");
    void setCustomerId("");
    void setOrderId("");
    void setOwing(null);
    mine.reset();
    paged.clearSort();
    paged.resetPage();
  };

  return {
    ...paged,
    query,
    status,
    milestone,
    reached,
    owing,
    search,
    overdue,
    dueBefore,
    customerId,
    orderId,
    hasFilters,
    changedFromDefault,
    receivablesOn,
    deliveredNotCollected,
    /**
     * Bật: ghi cả hai tham số lên URL (`owing=true`) để link gửi đi luôn ra cùng danh sách;
     * tắt: bỏ cả hai, về mặc định.
     */
    toggleDeliveredNotCollected: () => {
      const on = !deliveredNotCollected;
      void setMilestone(on ? "AFTER_DELIVERY" : null);
      void setOwing(on ? true : null);
      paged.resetPage();
    },
    setStatus: filter(setStatus),
    setMilestone: filter(setMilestone),
    setReached: filter(setReached),
    setSearch: filter(setSearch),
    setOverdue: filter(setOverdue),
    setDueBefore: filter(setDueBefore),
    setCustomerId: filter(setCustomerId),
    setOrderId: filter(setOrderId),
    responsibleToMe: mine.value === true,
    /** Phạm vi khách của bảng — dải số đếm đầu trang dùng đúng phạm vi này (§E2, B4). */
    kpiScope: {
      ready: mine.value !== undefined,
      responsibleToMe: mine.value === true,
      explicit: !mine.isDefault,
    },
    /** "Khách của tôi" lệch mặc định của hồ sơ (hiện chip trên thanh Cấu hình). */
    responsibleToMeChanged: !mine.isDefault,
    setResponsibleToMe: filter(mine.set),
    resetResponsibleToMe: () => {
      mine.reset();
      paged.resetPage();
    },
    /** Bật / tắt "Công nợ phải thu"; tắt thì xoá hẳn tham số khỏi URL. */
    toggleReceivables: () => {
      void setOwing(receivablesOn ? null : true);
      paged.resetPage();
    },
    /** "Bỏ bộ lọc" / "Đặt lại": về mặc định — xem mọi đợt, mới đổi trước. */
    clearFilters: clear,
  };
}

export type InstallmentListState = ReturnType<typeof useInstallmentListState>;
