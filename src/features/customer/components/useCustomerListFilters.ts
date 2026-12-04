"use client";

import {
  parseAsBoolean,
  parseAsString,
  parseAsStringLiteral,
  useQueryState,
  useQueryStates,
} from "nuqs";

import { CUSTOMER_API_STATUSES, STORAGE_KEYS } from "@/constants";
import { SALES_OWNER_STATES } from "@/constants/sales-owner";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useServerList } from "@/hooks/use-server-list";
import { toLocalIsoDate } from "@/lib/format/date";
import { textIncludes } from "@/lib/text-match";
import { useWorkProfile } from "@/components/backoffice/work-profiles";

import type { CustomerApiStatus } from "@/constants";
import type { SalesOwnerState } from "@/constants/sales-owner";
import type { Customer } from "@/features/customer/types";

/** Khoá URL của lọc header cột — tách khỏi ô tìm chính (`q`), không trùng `status` / `page` / `sort`. */
const COLUMN_FILTER_PARSERS = {
  custName: parseAsString.withDefault(""),
  custTaxCode: parseAsString.withDefault(""),
  custEmail: parseAsString.withDefault(""),
  custPhone: parseAsString.withDefault(""),
  custCreatedFrom: parseAsString.withDefault(""),
  custCreatedTo: parseAsString.withDefault(""),
};
export type CustomerColumnFilterKey = keyof typeof COLUMN_FILTER_PARSERS;

/**
 * Lọc theo người phụ trách — mỗi lựa chọn là tham số BE cùng tên trên URL (HOP-DONG-API-1 §C-K K-1, §E4), để liên kết
 * từ "Việc của bạn" (`?salesOwnerState=NEEDS_ASSIGNMENT|UNASSIGNED`) mở đúng danh sách đã đếm:
 * - `responsibleToMe` — "Khách của tôi": khách đang phụ trách hoặc đang lo thay hôm nay (QUYET-DINH B4);
 * - `coveredByMe` — "Đang lo thay";
 * - `salesOwnerState` — cần giao / chưa có Sale; `salesOwnerId` — khách của một Sale (BR-S11).
 * Các lựa chọn loại trừ nhau. Không có lựa chọn nào trên URL → mặc định "Khách của tôi" với hồ sơ công việc Kinh doanh,
 * "Tất cả" với hồ sơ khác; `responsibleToMe=false` trên URL là "Tất cả" do người dùng chọn. Khoá cũ `owner`
 * (`mine` / `needs-assignment` / id, liên kết từ thông báo cũ) vẫn đọc được.
 */
export const OWNER_FILTER_MINE = "responsible";
export const OWNER_FILTER_COVERED = "covered";
export const OWNER_FILTER_NEEDS = "state:NEEDS_ASSIGNMENT";
export const OWNER_FILTER_UNASSIGNED = "state:UNASSIGNED";

const OWNER_PARSERS = {
  responsibleToMe: parseAsBoolean,
  coveredByMe: parseAsBoolean,
  salesOwnerState: parseAsStringLiteral(SALES_OWNER_STATES),
  salesOwnerId: parseAsString,
  owner: parseAsString,
};

type OwnerUrl = {
  responsibleToMe: boolean | null;
  coveredByMe: boolean | null;
  salesOwnerState: SalesOwnerState | null;
  salesOwnerId: string | null;
  owner: string | null;
};

/** Lựa chọn đang áp (`""` = Tất cả, `null` = chưa biết — hồ sơ công việc đang tải). */
export function ownerChoice(url: OwnerUrl, profileDefault: boolean | undefined): string | null {
  if (url.salesOwnerId) return url.salesOwnerId;
  if (url.salesOwnerState) return `state:${url.salesOwnerState}`;
  if (url.coveredByMe) return OWNER_FILTER_COVERED;
  if (url.owner === "mine") return OWNER_FILTER_MINE;
  if (url.owner === "needs-assignment") return OWNER_FILTER_NEEDS;
  if (url.owner) return url.owner;
  const responsible = url.responsibleToMe ?? profileDefault;
  if (responsible === undefined) return null;
  return responsible ? OWNER_FILTER_MINE : "";
}

/** Tham số BE của một lựa chọn (gửi nguyên tên BE). */
export function ownerParams(choice: string) {
  if (choice === OWNER_FILTER_MINE) return { responsibleToMe: true };
  if (choice === OWNER_FILTER_COVERED) return { coveredByMe: true };
  const state = SALES_OWNER_STATES.find((value) => choice === `state:${value}`);
  if (state) return { salesOwnerState: state };
  return choice ? { salesOwnerId: choice } : {};
}

const inRange = (date: string, from: string, to: string) =>
  (!from || date >= from) && (!to || date <= to);

/**
 * Bộ lọc danh sách khách hàng (state-persistence): ô tìm / trạng thái / trang / sort qua `useServerList`, lọc header cột
 * trên URL (nuqs). BE `GET /customers` chỉ có một `q` (tên / email / SĐT / MST) và MỘT `status`:
 * - ô tìm chính ưu tiên gửi `q`; trống thì gửi chữ của ô lọc cột để BE thu hẹp, rồi lọc đúng cột ở FE;
 * - khoảng ngày tạo không có tham số BE → chỉ lọc trang đang xem (`rowFilter`, chú thích bảng nói rõ).
 */
export function useCustomerListFilters() {
  const list = useServerList(STORAGE_KEYS.adminCustomersConfig, CUSTOMER_API_STATUSES);
  const { filters } = list;
  const [columnFilters, setColumnFilters] = useQueryStates(COLUMN_FILTER_PARSERS);
  const [ownerUrl, setOwnerUrl] = useQueryStates(OWNER_PARSERS);
  const { profile } = useWorkProfile();
  // "Khách của tôi" mặc định với hồ sơ Kinh doanh (§E4); chưa biết hồ sơ → chưa gọi BE (`ready`).
  const profileDefault = profile === undefined ? undefined : profile === "sales";
  const choice = ownerChoice(ownerUrl, profileDefault);
  const owner = choice ?? "";
  const defaultChoice = profileDefault ? OWNER_FILTER_MINE : "";
  // D41: lọc "Thiếu MST" ở BE (`taxCodeMissing=true`)
  const [taxCodeMissing, setTaxCodeMissing] = useQueryState(
    "taxCodeMissing",
    parseAsBoolean.withDefault(false),
  );
  const name = useDebouncedValue(columnFilters.custName, 300).trim();
  const taxCode = useDebouncedValue(columnFilters.custTaxCode, 300).trim();
  const email = useDebouncedValue(columnFilters.custEmail, 300).trim();
  const phone = useDebouncedValue(columnFilters.custPhone, 300).trim();
  const { custCreatedFrom: createdFrom, custCreatedTo: createdTo } = columnFilters;
  // BE nhận MỘT trạng thái (CustomerStatus.valueOf) → lọc trạng thái chọn đơn.
  const status: CustomerApiStatus | undefined = filters.status[0];
  const hasColumnFilters = Object.values(columnFilters).some((value) => value.trim() !== "");

  return {
    list,
    filters,
    status,
    columnFilters,
    /** `q` gửi BE: ô tìm chính, không có thì chữ của ô lọc cột đầu tiên đang dùng. */
    serverQ: filters.debouncedQ.trim() || name || taxCode || email || phone || undefined,
    hasColumnFilters,
    // Lựa chọn mặc định của hồ sơ không tính là bộ lọc ("Bỏ bộ lọc" trả về đúng mặc định đó).
    hasFilters:
      list.hasBaseFilters ||
      hasColumnFilters ||
      (choice !== null && choice !== defaultChoice) ||
      taxCodeMissing,
    /** Hồ sơ công việc đã biết → gọi BE được với đúng mặc định. */
    ready: choice !== null,
    /** Lọc người phụ trách đang chọn (`""` = Tất cả) và tham số gửi BE. */
    owner,
    ownerParams: ownerParams(owner),
    setOwner: (next: string) => {
      const params = ownerParams(next);
      void setOwnerUrl({
        owner: null,
        // "Tất cả" khi mặc định là "Khách của tôi" phải ghi rõ trên URL
        responsibleToMe: next === "" && profileDefault ? false : (params.responsibleToMe ?? null),
        coveredByMe: params.coveredByMe ?? null,
        salesOwnerState: params.salesOwnerState ?? null,
        salesOwnerId: params.salesOwnerId ?? null,
      });
      void filters.setPage(1);
    },
    /** D41: chỉ khách "Thiếu MST". */
    taxCodeMissing,
    setTaxCodeMissing: (on: boolean) => {
      void setTaxCodeMissing(on || null);
      void filters.setPage(1);
    },
    setStatus: (next: CustomerApiStatus | null) => void filters.setStatus(next ? [next] : []),
    /** Đặt một hoặc nhiều lọc cột (khoảng ngày đổi cả hai đầu); chuỗi rỗng = bỏ khỏi URL. Về trang 1. */
    setColumnFilter: (values: Partial<Record<CustomerColumnFilterKey, string>>) => {
      void setColumnFilters(
        Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value || null])),
      );
      void filters.setPage(1);
    },
    /** Dòng khớp lọc cột (chỉ xét trang đang xem). */
    matches: (row: Customer) =>
      textIncludes(row.fullName, name) &&
      textIncludes(row.taxCode ?? "", taxCode) &&
      textIncludes(row.email, email) &&
      textIncludes(row.phone ?? "", phone) &&
      inRange(toLocalIsoDate(row.createdAt), createdFrom, createdTo),
    clear: () => {
      filters.reset();
      void setColumnFilters(null);
      void setOwnerUrl(null);
      void setTaxCodeMissing(null);
    },
  };
}

export type CustomerListFilters = ReturnType<typeof useCustomerListFilters>;
