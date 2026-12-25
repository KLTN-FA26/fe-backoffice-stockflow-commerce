import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { SHARED_QUERY_ROOTS } from "@/constants";

import { ApiError } from "@/lib/api/error";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createQueryKeys } from "@/lib/api/query-factory";

import {
  getProductionOrder,
  getSalesOrderBatches,
  getSalesOrderLines,
  listProductionOrderReceipts,
  listProductionOrders,
} from "./api";
import { getProductionSchedule } from "./schedule-api";
import { getWorkshopOptions, listWriteOffs } from "./workshop-choice-api";

import type { ListProductionOrderParams } from "./api";
import type { ProductionScheduleParams } from "./schedule-schemas";
import type { ProductionOrder } from "./types";
import type { WorkshopOptionsOf } from "./workshop-choice-schemas";
import type { PaginatedResponse } from "@/lib/api/query-factory";

/** Khoá gốc `production-orders` (= mã resource BE). Gửi xưởng / mẫu / nhập kho đổi chi tiết lẫn danh sách qua `all`. */
const base = createQueryKeys<ListProductionOrderParams>("production-orders");

export const productionOrderKeys = {
  ...base,
  writeOffs: (id: string) => [...base.detail(id), "write-offs"] as const,
  /** Xưởng của kho và phần còn thiếu — dưới root này: lập / sửa / huỷ đơn làm mới luôn. */
  workshopOptions: (of: WorkshopOptionsOf) => [...base.all, "workshop-options", of] as const,
  receipts: (id: string) => [...base.detail(id), "receipts"] as const,
  /** Số đơn bán + cửa sổ giao — dưới root đơn bán: dời cửa sổ giao (feature order) làm mới luôn. */
  salesOrderBatches: (salesOrderId: string) =>
    [SHARED_QUERY_ROOTS.salesOrders, "production-batches", salesOrderId] as const,
  salesOrderLines: (salesOrderId: string) =>
    [SHARED_QUERY_ROOTS.salesOrders, "production-lines", salesOrderId] as const,
};

export const scheduleKeys = {
  all: [SHARED_QUERY_ROOTS.productionSchedule] as const,
  view: (params: ProductionScheduleParams) => [...scheduleKeys.all, params] as const,
};

/** 4xx (thiếu quyền, không tìm thấy) không thử lại — QueryClient mặc định đã vậy, giữ tường minh cho query phụ. */
const noRetryOn4xx = (failureCount: number, error: unknown) =>
  !(error instanceof ApiError && error.status < 500) && failureCount < 2;

/**
 * Danh sách Đơn sản xuất, tuỳ chọn `select` (vd lọc trong trang). Key dưới `production-orders` → mutation làm mới.
 */
export function useProductionOrderPage(
  params: ListProductionOrderParams,
  options: {
    enabled: boolean;
    select?: (page: PaginatedResponse<ProductionOrder>) => PaginatedResponse<ProductionOrder>;
  },
) {
  return useQuery({
    queryKey: productionOrderKeys.list(params),
    queryFn: ({ signal }) => listProductionOrders(params, signal),
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.list,
    ...options,
  });
}

export const useProductionOrder = createDetailQuery<ProductionOrder>(base, getProductionOrder);

/** Xưởng đang dùng của kho và dữ kiện từng dòng (production-orders:CREATE). `null` = chưa cần đọc. */
export function useWorkshopOptions(of: WorkshopOptionsOf | null) {
  return useQuery({
    queryKey: productionOrderKeys.workshopOptions(of ?? { cardId: "" }),
    queryFn: ({ signal }) => getWorkshopOptions(of ?? { cardId: "" }, signal),
    enabled: of !== null,
    retry: noRetryOn4xx,
    ...QUERY_TIMES.list,
  });
}

/** Thùng đã ghi hỏng của đơn (17 §4.13) — nguồn lập đơn bù. */
export function useWriteOffs(id: string, enabled: boolean) {
  return useQuery({
    queryKey: productionOrderKeys.writeOffs(id),
    queryFn: ({ signal }) => listWriteOffs(id, signal),
    enabled,
    retry: noRetryOn4xx,
    ...QUERY_TIMES.list,
  });
}

/** Số đơn bán + đợt giao để hiện trên chi tiết. Thiếu quyền → tắt, giao diện hiện mã rút gọn. */
export function useSalesOrderBatches(salesOrderId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: productionOrderKeys.salesOrderBatches(salesOrderId ?? ""),
    queryFn: ({ signal }) => getSalesOrderBatches(salesOrderId ?? "", signal),
    enabled: enabled && Boolean(salesOrderId),
    retry: noRetryOn4xx,
    ...QUERY_TIMES.detail,
  });
}

/** Thiết kế của từng dòng đơn bán — panel lập Đơn sản xuất hiện hàng in là hàng nào. */
export function useSalesOrderLines(salesOrderId: string, enabled = true) {
  return useQuery({
    queryKey: productionOrderKeys.salesOrderLines(salesOrderId),
    queryFn: ({ signal }) => getSalesOrderLines(salesOrderId, signal),
    enabled,
    retry: noRetryOn4xx,
    ...QUERY_TIMES.detail,
  });
}

export function useProductionSchedule(params: ProductionScheduleParams, enabled = true) {
  return useQuery({
    queryKey: scheduleKeys.view(params),
    queryFn: ({ signal }) => getProductionSchedule(params, signal),
    enabled,
    ...QUERY_TIMES.list,
  });
}

/** Phiếu nhập của Đơn sản xuất (tab "Phiếu nhập"). Thiếu goods-receipts:READ → tắt (403 làm tải lại quyền toàn app). */
export function useProductionOrderReceipts(id: string, enabled: boolean) {
  return useQuery({
    queryKey: productionOrderKeys.receipts(id),
    queryFn: ({ signal }) => listProductionOrderReceipts(id, signal),
    enabled,
    retry: noRetryOn4xx,
    ...QUERY_TIMES.list,
  });
}
