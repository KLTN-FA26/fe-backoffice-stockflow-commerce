/**
 * Tiến độ đơn của khách — API (HOP-DONG-API-1 §C-G G-1):
 *
 *   GET /production-progress?view&responsibleToMe&customerId&salesOrderId&page&size — `production-schedule:READ`, chỉ back
 *       office (Quản lý kho chỉ thấy kho mình như lịch sản xuất). `view` = ALL (mặc định) | WAITING_STOCK |
 *       AWAITING_SAMPLE | AT_RISK — mã khác 400 VALIDATION_FAILED. `size` ≤ 100. Trả `{ rows: PageResponse, orderCount }`.
 *   GET /production-orders/{poId}/sample-rounds/{roundId}/media/{mediaId}/view-url — `production-orders:READ`, back office:
 *       link xem một ảnh / video của vòng mẫu, sống vài phút (BE `no-store`). Feature tự gọi (không import
 *       `features/production-order` — R6 B1).
 */

import { api } from "@/lib/api/client";

import { productionProgressDto, sampleMediaLinkDto } from "./schemas";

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

/** Link xem một ảnh / video của vòng mẫu (ngăn "Xem mẫu in"). */
export async function getSampleMediaLink(
  input: { productionOrderId: string; roundId: string; mediaId: string },
  signal?: AbortSignal,
): Promise<{ url: string; expiresAt?: string | null }> {
  const path = [
    "/production-orders",
    encodeURIComponent(input.productionOrderId),
    "sample-rounds",
    encodeURIComponent(input.roundId),
    "media",
    encodeURIComponent(input.mediaId),
    "view-url",
  ].join("/");
  const { data } = await api.get<unknown>(path, { signal });
  return sampleMediaLinkDto.parse(data);
}
