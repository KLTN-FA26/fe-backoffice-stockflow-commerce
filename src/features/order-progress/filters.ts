/**
 * Bộ lọc trên URL của "Tiến độ đơn của khách" (HOP-DONG-API-1 §E6). Tên và giá trị trùng tham số BE và đi nguyên sang BE —
 * ô "Việc của bạn" mở `?view=AWAITING_SAMPLE&responsibleToMe=true`, `?view=AT_RISK&responsibleToMe=true`,
 * `?view=AT_RISK`. `responsibleToMe` mặc định bật cho hồ sơ công việc `sales`, tắt với hồ sơ khác; có trên URL thì thắng.
 */

import { parseAsBoolean, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import {
  ORDER_PROGRESS_DEFAULT_VIEW,
  ORDER_PROGRESS_STORAGE_KEY,
  ORDER_PROGRESS_VIEWS,
} from "@/constants/labels-order-progress";
import { usePagedList } from "@/hooks/use-paged-list";

import type { OrderProgressView } from "@/constants/labels-order-progress";
import type { ProductionProgressParams } from "./types";

const NO_SORT = new Set<string>();

const PARSERS = {
  view: parseAsStringLiteral(ORDER_PROGRESS_VIEWS),
  responsibleToMe: parseAsBoolean,
  customerId: parseAsString,
  salesOrderId: parseAsString,
};

/**
 * @param profileDefault mặc định của "Khách tôi phụ trách" theo hồ sơ công việc: `true` cho `sales`, `undefined` khi quyền
 *   chưa tải xong (khi đó và URL không nói gì thì `ready` = false, màn chưa gọi BE).
 */
export function useOrderProgressFilters(profileDefault: boolean | undefined) {
  const paged = usePagedList(ORDER_PROGRESS_STORAGE_KEY, NO_SORT);
  const [values, setValues] = useQueryStates(PARSERS);
  const responsibleToMe = values.responsibleToMe ?? profileDefault ?? false;
  const ready = values.responsibleToMe !== null || profileDefault !== undefined;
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
    setResponsibleToMe: (next: boolean) => set({ responsibleToMe: next }),
    customerId: values.customerId ?? "",
    setCustomerId: (next: string) => set({ customerId: next || null }),
    salesOrderId: values.salesOrderId ?? "",
    setSalesOrderId: (next: string) => set({ salesOrderId: next || null }),
    ready,
    params,
    paged,
    /** Bộ lọc ngoài tab đang bật (tab không tính — mỗi tab có danh sách rỗng riêng). */
    hasFilters: responsibleToMe || !!values.customerId || !!values.salesOrderId,
    reset: () =>
      set({
        customerId: null,
        salesOrderId: null,
        // Mặc định đang bật (hồ sơ sales) → ghi rõ false, không thì mặc định bật lại ngay
        responsibleToMe: profileDefault ? false : null,
      }),
  };
}

export type OrderProgressFilters = ReturnType<typeof useOrderProgressFilters>;
