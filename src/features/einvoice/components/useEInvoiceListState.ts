"use client";

import { parseAsBoolean, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import {
  EINVOICE_LATE_WARNING,
  EINVOICE_STATUSES,
  EINVOICE_STORAGE_KEYS,
  EINVOICE_TYPES,
  EINVOICE_WARNINGS,
} from "@/constants/einvoice";
import { usePagedList } from "@/hooks/use-paged-list";
import { useResponsibleToMeFilter } from "@/components/backoffice/work-profiles";

import { useEInvoices } from "../queries";

const NO_SORT = new Set<string>();

/**
 * Trạng thái danh sách hoá đơn — mọi bộ lọc trên URL (nuqs) với ĐÚNG tên và giá trị tham số của BE `GET /einvoices`
 * (`status`, `type`, `warning`, `responsibleToMe`, `orderId`, `customerId`, `issuedFrom`, `issuedTo`), để liên kết từ "Việc
 * của bạn" (vd `?warning=BUYER_PROFILE_INCOMPLETE&responsibleToMe=true`) mở đúng danh sách đã đếm. "Quá hạn phát hành"
 * (`overdue`) là cờ của màn, gửi BE thành `dueBefore`. BE nhận MỘT trạng thái / loại; hoá đơn xếp theo lần đổi gần
 * nhất trước ở mọi bộ lọc (WF05, chủ sở hữu chốt) — hạn phát hành là cột và bộ lọc, không phải thứ tự.
 */
export function useEInvoiceListState(canRead: boolean) {
  const paged = usePagedList(EINVOICE_STORAGE_KEYS.listConfig, NO_SORT);
  const [status, setStatus] = useQueryState("status", parseAsStringLiteral(EINVOICE_STATUSES));
  const [type, setType] = useQueryState("type", parseAsStringLiteral(EINVOICE_TYPES));
  const [issuedFrom, setIssuedFrom] = useQueryState("issuedFrom", parseAsString.withDefault(""));
  const [issuedTo, setIssuedTo] = useQueryState("issuedTo", parseAsString.withDefault(""));
  const [overdue, setOverdue] = useQueryState("overdue", parseAsBoolean);
  // BE `?warning=` (enum `EInvoice.Warning`); "Hoá đơn lập trễ" (WF-05 Q-10) = `ISSUED_LATE`
  const [warning, setWarning] = useQueryState("warning", parseAsStringLiteral(EINVOICE_WARNINGS));
  // "Đang gửi quá 30 phút" của màn tài chính: gửi nhà cung cấp trước mốc này (BE `submittedBefore`, instant ISO)
  const [submittedBefore, setSubmittedBefore] = useQueryState(
    "submittedBefore",
    parseAsString.withDefault(""),
  );
  const [orderId, setOrderId] = useQueryState("orderId", parseAsString.withDefault(""));
  const [customerId, setCustomerId] = useQueryState("customerId", parseAsString.withDefault(""));
  // "Khách tôi phụ trách" (HOP-DONG-API-1 §E8): URL thắng; vắng thì TẮT ở mọi hồ sơ, kể cả Kinh doanh (WF05: trang mở ở
  // "Tất cả"). `undefined` khi hồ sơ chưa biết (quyền đang tải) — danh sách chờ, không gọi BE với mặc định sai rồi gọi lại.
  const responsible = useResponsibleToMeFilter({ defaultForSales: false });

  const query = useEInvoices(
    {
      page: paged.apiPage,
      size: paged.pageSize,
      status: status ?? undefined,
      type: type ?? undefined,
      issuedFrom: issuedFrom || undefined,
      issuedTo: issuedTo || undefined,
      // Quá hạn phát hành = chưa phát hành và hạn trước "bây giờ" (BE `dueBefore`)
      dueBefore: overdue ? new Date().toISOString().slice(0, 16) + ":00Z" : undefined,
      orderId: orderId || undefined,
      customerId: customerId || undefined,
      warning: warning ?? undefined,
      submittedBefore: submittedBefore || undefined,
      responsibleToMe: responsible.value === true,
    },
    { enabled: canRead && responsible.value !== undefined },
  );

  // "Khách tôi phụ trách" ở giá trị mặc định của hồ sơ không tính là bộ lọc (bỏ lọc trả về đúng mặc định đó).
  const responsibleFiltered = !responsible.isDefault;
  const hasFilters =
    !!status ||
    !!type ||
    !!issuedFrom ||
    !!issuedTo ||
    !!overdue ||
    !!warning ||
    !!submittedBefore ||
    !!orderId ||
    !!customerId ||
    responsibleFiltered;
  const filter =
    <T>(setter: (value: T) => unknown) =>
    (value: T) => {
      void setter(value);
      paged.resetPage();
    };

  return {
    ...paged,
    query,
    status,
    type,
    issuedFrom,
    issuedTo,
    overdue,
    warning,
    submittedBefore,
    late: warning === EINVOICE_LATE_WARNING,
    orderId,
    customerId,
    responsibleToMe: responsible.value,
    hasFilters,
    pendingOn: status === "DRAFT",
    setStatus: filter(setStatus),
    setType: filter(setType),
    setIssuedFrom: filter(setIssuedFrom),
    setIssuedTo: filter(setIssuedTo),
    setOverdue: filter(setOverdue),
    setWarning: filter(setWarning),
    setSubmittedBefore: filter(setSubmittedBefore),
    setLate: filter((on: boolean | null) => setWarning(on ? EINVOICE_LATE_WARNING : null)),
    setOrderId: filter(setOrderId),
    setCustomerId: filter(setCustomerId),
    setResponsibleToMe: filter(responsible.set),
    clearFilters: () => {
      for (const clear of [setStatus, setType, setOverdue, setWarning]) void clear(null);
      responsible.reset();
      for (const clear of [
        setIssuedFrom,
        setIssuedTo,
        setOrderId,
        setCustomerId,
        setSubmittedBefore,
      ])
        void clear("");
      paged.resetPage();
    },
  };
}

export type EInvoiceListState = ReturnType<typeof useEInvoiceListState>;
