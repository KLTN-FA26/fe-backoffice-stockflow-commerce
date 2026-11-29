/**
 * Tiến độ đơn của khách — API (HOP-DONG-API-1 §C-G G-1):
 *
 *   GET /production-progress?view&responsibleToMe&customerId&salesOrderId&page&size — `production-schedule:READ`, chỉ back
 *       office (Quản lý kho chỉ thấy kho mình như lịch sản xuất). `view` = ALL (mặc định) | WAITING_STOCK |
 *       AWAITING_SAMPLE | AT_RISK — mã khác 400 VALIDATION_FAILED. `size` ≤ 100. Trả `{ rows: PageResponse, orderCount }`.
 */

import { api } from "@/lib/api/client";

import { productionProgressDto } from "./schemas";

import type { ProductionProgressPage, ProductionProgressParams } from "./types";

export const PRODUCTION_PROGRESS_PATH = "/production-progress";

/**
 * Tham số gửi BE: đúng tên và giá trị trên URL của màn (ô "Việc của bạn" đếm bằng cùng tham số); giá trị rỗng / tắt thì
 * không gửi (BE hiểu vắng = mặc định).
 */
export function toProgressQuery(params: ProductionProgressParams): Record<string, unknown> {
  return {
    view: params.view,
    responsibleToMe: params.responsibleToMe || undefined,
    customerId: params.customerId || undefined,
    salesOrderId: params.salesOrderId || undefined,
    page: params.page,
    size: params.size,
  };
}

export async function getProductionProgress(
  params: ProductionProgressParams,
  signal?: AbortSignal,
): Promise<ProductionProgressPage> {
  const { data } = await api.get<unknown>(PRODUCTION_PROGRESS_PATH, {
    params: toProgressQuery(params),
    signal,
  });
  const parsed = productionProgressDto.parse(data);
  return { ...parsed.rows, orderCount: parsed.orderCount };
}
