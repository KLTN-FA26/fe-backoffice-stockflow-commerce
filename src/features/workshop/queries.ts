import { useQuery } from "@tanstack/react-query";

import { SHARED_QUERY_ROOTS } from "@/constants";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createQueryKeys } from "@/lib/api/query-factory";

import { getWorkshop, listPrintMethodChoices, listWorkshopProgress, listWorkshops } from "./api";
import { workshopPage } from "./selectors";

import type { FiguresOf, WorkshopPageParams } from "./selectors";
import type { Workshop } from "./types";

/**
 * Khoá gốc `workshops` (= mã resource BE). Danh bạ xưởng cho màn khác (`lib/references/workshop-options`) nằm dưới cùng
 * root nên mọi mutation ở đây làm mới cả hai qua `all`.
 */
export const workshopKeys = {
  ...createQueryKeys<Record<string, unknown>>(SHARED_QUERY_ROOTS.workshops),
  every: [SHARED_QUERY_ROOTS.workshops, "every"] as const,
  /**
   * Dưới root `production-orders`: số thùng đổi khi gửi / huỷ / đóng đơn, bàn giao, rút bàn giao, xác nhận / huỷ phiếu nhập,
   * và các mutation đó đều đã làm mới root này.
   */
  progress: [SHARED_QUERY_ROOTS.productionOrders, "workshop-progress"] as const,
};

/** Mọi xưởng, BE trả một lần: lọc, tìm và chia trang tại chỗ (`workshopPage`). */
export function useWorkshopPage(
  params: WorkshopPageParams,
  figuresOf: FiguresOf,
  enabled: boolean,
) {
  return useQuery({
    queryKey: workshopKeys.every,
    queryFn: ({ signal }) => listWorkshops(signal),
    select: (workshops) => workshopPage(workshops, params, figuresOf),
    enabled,
    ...QUERY_TIMES.list,
  });
}

/** Số thùng đang làm của mọi xưởng; ghép vào danh sách theo id nên lọc kho áp dụng luôn cho cả hai. */
export function useWorkshopProgress(enabled: boolean) {
  return useQuery({
    queryKey: workshopKeys.progress,
    queryFn: ({ signal }) => listWorkshopProgress(signal),
    enabled,
    ...QUERY_TIMES.list,
  });
}

/** Chi tiết kèm `usage` — hộp "Ngừng dùng" hiện việc xưởng đang có. */
export const useWorkshop = createDetailQuery<Workshop>(workshopKeys, getWorkshop);

/** Cách in đang dùng — khoá dưới gốc cấu hình in để sửa cách in thì ô chọn cũng mới. */
export function usePrintMethodChoices(enabled: boolean) {
  return useQuery({
    queryKey: [SHARED_QUERY_ROOTS.printMethods, "workshop-choices"],
    queryFn: ({ signal }) => listPrintMethodChoices(signal),
    ...QUERY_TIMES.list,
    enabled,
  });
}
