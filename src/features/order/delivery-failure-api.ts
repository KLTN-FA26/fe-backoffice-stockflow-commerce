/**
 * Ca giao thất bại — API đọc (hợp đồng API P7 §A; docs 17 §4.15, §5.7). Lệnh ghi: `failure-case-api.ts`.
 *
 *   GET /orders/delivery-failures?status&responsibleToMe&overdue&limit — sales-orders:READ (việc của Sale)
 *   GET /orders/delivery-failures/count?status&responsibleToMe&overdue → {count}
 *   GET /orders/{orderId}/delivery-failures — ca của đơn, cũ nhất trước
 *   GET /orders/delivery-failures/refunds-owed — giữ cho ca cũ D58 (phí giao lại phải hoàn tay)
 *
 * Danh sách KHÔNG phân trang (BE trả `List`, `limit` ≤ 200).
 */

import { z } from "zod";

import { DELIVERY_FAILURE_LIMITS } from "@/constants";
import { api } from "@/lib/api/client";

import { ORDERS_PATH, orderPath } from "./api";
import { deliveryFailureCaseListSchema } from "./delivery-failure-schemas";

import type { DeliveryFailureCase } from "./delivery-failure-schemas";

export interface ListDeliveryFailureParams {
  /** BE `DeliveryFailureCase.Status`; vắng = mọi trạng thái. */
  status?: "OPEN" | "REDELIVERY" | "AWAITING_CUSTOMER" | "REDELIVERED" | "CANCELLED";
  /** Q-6: khách người gọi đang phụ trách / lo thay hôm nay (QUYET-DINH B4). */
  responsibleToMe?: boolean;
  /** D58: chỉ ca quá hạn khách trả lời (BE mặc định false). */
  overdue?: boolean;
}

/** Tham số query chung của danh sách và số đếm: cờ false không gửi (BE mặc định false). */
const listQuery = (params: ListDeliveryFailureParams) => ({
  status: params.status,
  responsibleToMe: params.responsibleToMe || undefined,
  overdue: params.overdue || undefined,
});

export async function listDeliveryFailures(
  params: ListDeliveryFailureParams,
  signal?: AbortSignal,
): Promise<DeliveryFailureCase[]> {
  const { data } = await api.get<unknown>(`${ORDERS_PATH}/delivery-failures`, {
    params: { ...listQuery(params), limit: DELIVERY_FAILURE_LIMITS.listLimit },
    signal,
  });
  return deliveryFailureCaseListSchema.parse(data);
}

/** BE `CountResponse` (Q-7). */
const countSchema = z.object({ count: z.number().int().nonnegative() });

/** Số hồ sơ khớp cùng bộ lọc với danh sách (Q-7) — danh sách bị cắt ở `limit` thì đây là tổng thật. */
export async function countDeliveryFailures(
  params: ListDeliveryFailureParams,
  signal?: AbortSignal,
): Promise<number> {
  const { data } = await api.get<unknown>(`${ORDERS_PATH}/delivery-failures/count`, {
    params: listQuery(params),
    signal,
  });
  return countSchema.parse(data).count;
}

/**
 * Ca có phí giao lại phải hoàn tay (D58 §2.L): `GET /orders/delivery-failures/refunds-owed?limit&responsibleToMe`,
 * `sales-orders:READ` (không giới hạn kho), mới nhất trước, chỉ ca có `redeliveryFeeRefundOwed > 0`.
 */
export async function listRedeliveryRefundsOwed(
  params: { limit: number; responsibleToMe?: boolean },
  signal?: AbortSignal,
): Promise<DeliveryFailureCase[]> {
  const { data } = await api.get<unknown>(`${ORDERS_PATH}/delivery-failures/refunds-owed`, {
    params: { limit: params.limit, responsibleToMe: params.responsibleToMe || undefined },
    signal,
  });
  return deliveryFailureCaseListSchema.parse(data);
}

export async function listOrderDeliveryFailures(
  orderId: string,
  signal?: AbortSignal,
): Promise<DeliveryFailureCase[]> {
  const { data } = await api.get<unknown>(orderPath(orderId, "/delivery-failures"), { signal });
  return deliveryFailureCaseListSchema.parse(data);
}
