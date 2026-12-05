/**
 * S-3 `GET /customers/payment-schedules` (`customer-payment-schedules:READ`, chỉ back-office): `awaitingApproval` (bỏ
 * trống = mọi lịch; true = có đợt sau giao chưa duyệt; false = lịch đã đặt không chờ duyệt), `responsibleToMe`, trang
 * 0-based. Lịch đổi gần nhất trước (SORT-COL-0303).
 */

import { api } from "@/lib/api/client";

import { paymentScheduleQueuePageSchema } from "./schemas";

import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type { PaymentScheduleQueueRow } from "./types";

export interface PaymentScheduleQueueParams extends ListQueryParams {
  page?: number;
  size?: number;
  /** Bỏ trống = mọi lịch (tab "Tất cả"). */
  awaitingApproval?: boolean;
  responsibleToMe?: boolean;
}

export async function listPaymentScheduleQueue(
  params: PaymentScheduleQueueParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<PaymentScheduleQueueRow>> {
  const query = new URLSearchParams({
    page: String(Math.max(0, params.page ?? 0)),
    size: String(params.size ?? 20),
  });
  if (params.awaitingApproval !== undefined) {
    query.set("awaitingApproval", String(params.awaitingApproval));
  }
  if (params.responsibleToMe) query.set("responsibleToMe", "true");
  const { data } = await api.get<unknown>("/customers/payment-schedules", {
    params: query,
    signal,
  });
  return paymentScheduleQueuePageSchema.parse(data);
}
