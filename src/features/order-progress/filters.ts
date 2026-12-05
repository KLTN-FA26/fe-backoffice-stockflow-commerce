/**
 * Bộ lọc trên URL của "Tiến độ đơn của khách" (HOP-DONG-API-1 §E6). Tên và giá trị trùng tham số BE và đi nguyên sang BE —
 * ô "Việc của bạn" mở `?view=AWAITING_SAMPLE&responsibleToMe=true`, `?view=AT_RISK&responsibleToMe=true`,
 * `?view=AT_RISK`. `responsibleToMe` mặc định TẮT ở trang này cho mọi hồ sơ, kể cả `sales` (trang mở ra thấy tất cả;
 * bật "Khách tôi phụ trách" là lựa chọn của người dùng, ghi lên URL); có trên URL thì thắng.
 * Mặc định đó KHÔNG phải bộ lọc: rỗng ở mặc định là "Không có đơn nào đang chờ", "Bỏ bộ lọc" / "Đặt lại" trả về đúng nó.
 */

import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import {
  ORDER_PROGRESS_DEFAULT_VIEW,
  ORDER_PROGRESS_VIEWS,
} from "@/constants/labels-order-progress";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { usePagedList } from "@/hooks/use-paged-list";
import { useResponsibleToMeFilter } from "@/components/backoffice/work-profiles";

import type { OrderProgressView } from "@/constants/labels-order-progress";
import type { ProductionProgressParams } from "./types";

const NO_SORT = new Set<string>();

const PARSERS = {
  view: parseAsStringLiteral(ORDER_PROGRESS_VIEWS),
  customerId: parseAsString,
  salesOrderId: parseAsString,
};

/**
 * "Khách tôi phụ trách" (`useResponsibleToMeFilter`, `defaultForSales: false` — mặc định tắt cả với hồ sơ Kinh doanh):
 * quyền chưa tải xong và URL không nói gì thì `ready` = false, màn chưa gọi BE.
 */
export function useOrderProgressFilters() {
  const paged = usePagedList(STORAGE_KEYS.adminOrderProgressConfig, NO_SORT);
  const [values, setValues] = useQueryStates(PARSERS);
  const responsible = useResponsibleToMeFilter({ defaultForSales: false });
  const responsibleToMe = responsible.value === true;
  const ready = responsible.value !== undefined;
  const view: OrderProgressView = values.view ?? ORDER_PROGRESS_DEFAULT_VIEW;
  const set = (patch: Partial<typeof values>) => {
    void setValues(patch);
    paged.resetPage();
  };
  const params: ProductionProgressParams = {
    view: values.view ?? undefined,
    responsibleToMe: responsibleToMe || undefined,
    customerId: values.customerId ?? undefined,
    salesOrderId: values.salesOrderId ?? undefined,
    page: paged.apiPage,
    size: paged.pageSize,
  };
  return {
    view,
    setView: (next: OrderProgressView) =>
      set({ view: next === ORDER_PROGRESS_DEFAULT_VIEW ? null : next }),
    responsibleToMe,
    setResponsibleToMe: (next: boolean) => {
      responsible.set(next);
      paged.resetPage();
    },
    /** "Khách tôi phụ trách" lệch mặc định của trang (tắt với mọi hồ sơ). */
    responsibleToMeChanged: !responsible.isDefault,
    resetResponsibleToMe: () => {
      responsible.reset();
      paged.resetPage();
    },
    customerId: values.customerId ?? "",
    setCustomerId: (next: string) => set({ customerId: next || null }),
    salesOrderId: values.salesOrderId ?? "",
    setSalesOrderId: (next: string) => set({ salesOrderId: next || null }),
    ready,
    params,
    paged,
    /**
     * Bộ lọc ngoài tab đang bật (tab không tính — mỗi tab có danh sách rỗng riêng). "Khách tôi phụ trách" ở mặc định của
     * hồ sơ không tính.
     */
    hasFilters: !responsible.isDefault || !!values.customerId || !!values.salesOrderId,
    /** Về mặc định của trang: tắt "Khách tôi phụ trách" (mọi hồ sơ). */
    reset: () => {
      set({ customerId: null, salesOrderId: null });
      responsible.reset();
    },
  };
}

export type OrderProgressFilters = ReturnType<typeof useOrderProgressFilters>;
