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
import { useWorkProfile } from "@/components/backoffice/work-profiles";

import { useEInvoices } from "../queries";

const NO_SORT = new Set<string>();

/**
 * "Khách tôi phụ trách" (HOP-DONG-API-1 §E8): giá trị trên URL `responsibleToMe` thắng; vắng thì mặc định bật với hồ sơ
 * công việc "Kinh doanh", tắt với hồ sơ khác. `undefined` khi hồ sơ chưa biết (quyền đang tải) — danh sách chờ, không gọi
 * BE với mặc định sai rồi gọi lại.
 */
function useResponsibleToMe() {
  const { profile } = useWorkProfile();
  const [fromUrl, setResponsibleToMe] = useQueryState("responsibleToMe", parseAsBoolean);
  const fallback = profile === undefined ? undefined : profile === "sales";
  const value = fromUrl ?? fallback;
  return { value, fallback, setResponsibleToMe };
}

/**
 * Trạng thái danh sách hoá đơn — mọi bộ lọc trên URL (nuqs) với ĐÚNG tên và giá trị tham số của BE `GET /einvoices`
 * (`status`, `type`, `warning`, `responsibleToMe`, `orderId`, `customerId`, `issuedFrom`, `issuedTo`), để liên kết từ "Việc
 * của bạn" (vd `?warning=BUYER_PROFILE_INCOMPLETE&responsibleToMe=true`) mở đúng danh sách đã đếm. "Quá hạn phát hành"
 * (`overdue`) là cờ của màn, gửi BE thành `dueBefore`. BE nhận MỘT trạng thái / loại và tự xếp: chưa phát hành trước,
 * hạn gần trước.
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
  const [orderId, setOrderId] = useQueryState("orderId", parseAsString.withDefault(""));
  const [customerId, setCustomerId] = useQueryState("customerId", parseAsString.withDefault(""));
  const responsible = useResponsibleToMe();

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
      responsibleToMe: responsible.value === true,
    },
    { enabled: canRead && responsible.value !== undefined },
  );

  // "Khách tôi phụ trách" ở giá trị mặc định của hồ sơ không tính là bộ lọc (bỏ lọc trả về đúng mặc định đó).
  const responsibleFiltered =
    responsible.value !== undefined && responsible.value !== responsible.fallback;
  const hasFilters =
    !!status ||
    !!type ||
    !!issuedFrom ||
    !!issuedTo ||
    !!overdue ||
    !!warning ||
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
    setLate: filter((on: boolean | null) => setWarning(on ? EINVOICE_LATE_WARNING : null)),
    setOrderId: filter(setOrderId),
    setCustomerId: filter(setCustomerId),
    setResponsibleToMe: filter(responsible.setResponsibleToMe),
    clearFilters: () => {
      for (const clear of [
        setStatus,
        setType,
        setOverdue,
        setWarning,
        responsible.setResponsibleToMe,
      ])
        void clear(null);
      for (const clear of [setIssuedFrom, setIssuedTo, setOrderId, setCustomerId]) void clear("");
      paged.resetPage();
    },
  };
}

export type EInvoiceListState = ReturnType<typeof useEInvoiceListState>;
