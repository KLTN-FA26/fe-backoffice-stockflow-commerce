/**
 * Lô hàng hoàn về — API đọc + chấm dứt (BE `DeliveryFailureController`, WF-05 GH-1, D58; docs 17 §4.15):
 *
 *   GET  /orders/delivery-failures?status&responsibleToMe&overdue&limit — sales-orders:READ (WM chỉ thấy ca hàng về kho
 *        mình; `responsibleToMe` Q-6; `overdue` D58: quá hạn khách trả lời)
 *   GET  /orders/delivery-failures/count?status&responsibleToMe&overdue → {count} — cùng guard (Q-7)
 *   GET  /orders/{orderId}/delivery-failures               — sales-orders:READ, ca cũ nhất trước
 *   POST /orders/{orderId}/delivery-failures/{caseId}/cancellation
 *        {note, agreedFee?, feeBearer?, cause?, basis?, otherCauses?} — sales-order-cancellations:UPDATE
 *   POST /orders/{orderId}/delivery-failures/cancellation  (chưa có ca) — cùng body, thực tế chỉ `basis = AGREED`
 *   `feeBearer` (`CUSTOMER` | `COMPANY`, D46/D50) đi kèm `agreedFee` và chỉ khi có `agreedFee`.
 *
 * Giao lại / rút quyết định / gợi ý phí: `redelivery-api.ts`. Danh sách KHÔNG phân trang (BE trả `List`, `limit` ≤ 200).
 * Mọi thao tác ghi gửi kèm Idempotency-Key.
 */

import { z } from "zod";

import { DELIVERY_FAILURE_LIMITS } from "@/constants";
import { api } from "@/lib/api/client";
import { idempotencyRequestConfig } from "@/lib/api/idempotency";

import { ORDERS_PATH, orderPath } from "./api";
import {
  deliveryFailureCaseListSchema,
  deliveryFailureCaseSchema,
} from "./delivery-failure-schemas";

import type { CancelUndeliveredValues } from "./delivery-failure-input-schemas";
import type { DeliveryFailureCase } from "./delivery-failure-schemas";

export interface ListDeliveryFailureParams {
  /** BE `DeliveryFailureCase.Status`; vắng = mọi trạng thái. */
  status?: "OPEN" | "REDELIVERY" | "REDELIVERED" | "CANCELLED";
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

const casePath = (orderId: string, caseId: string, step: string) =>
  orderPath(orderId, `/delivery-failures/${encodeURIComponent(caseId)}/${step}`);

export type CancelUndeliveredInput = CancelUndeliveredValues & {
  orderId: string;
  /** Vắng = chấm dứt khi lô hoàn chưa có ca. */
  caseId?: string;
  idempotencyKey?: string;
};

/**
 * Chấm dứt phần chưa giao — theo ca, hoặc (không `caseId`) khi lô hoàn chưa có ca. Phí 0 thì KHÔNG gửi `agreedFee` /
 * `feeBearer`. Trả các ca bị ảnh hưởng.
 */
export async function cancelUndelivered(
  input: CancelUndeliveredInput,
): Promise<DeliveryFailureCase[]> {
  const { orderId, caseId, idempotencyKey, agreedFee, feeBearer, ...rest } = input;
  const body = agreedFee ? { ...rest, agreedFee, feeBearer } : rest;
  const config = idempotencyRequestConfig(idempotencyKey);
  if (caseId) {
    const { data } = await api.post<unknown>(
      casePath(orderId, caseId, "cancellation"),
      body,
      config,
    );
    return [deliveryFailureCaseSchema.parse(data)];
  }
  const { data } = await api.post<unknown>(
    orderPath(orderId, "/delivery-failures/cancellation"),
    body,
    config,
  );
  return deliveryFailureCaseListSchema.parse(data);
}
