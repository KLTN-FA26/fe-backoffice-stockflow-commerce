/**
 * Giao lại hàng hoàn — API (BE `DeliveryFailureController`, D58; docs 17 §4.15 bước 63–65):
 *
 *   POST /orders/{orderId}/delivery-failures/{caseId}/redelivery
 *        {mode, travelsWithBatchId?, cause, redeliveryFee, note} — sales-order-holds:UPDATE (Sale gõ phí giao lại)
 *   POST /orders/{orderId}/delivery-failures/{caseId}/redelivery-withdrawal {note} — sales-order-holds:UPDATE
 *
 * Quyết định 02/12/2026: bỏ gợi ý phí giao lại (`…/redelivery-fee-suggestions`, `feeSuggestionId`) — giao lại = đặt xe
 * mới ngoài hệ thống, phí là số Sale nhập. Mọi lệnh ghi gửi kèm Idempotency-Key. Trả `DeliveryFailureCase` đã parse.
 */

import { api } from "@/lib/api/client";
import { idempotencyRequestConfig } from "@/lib/api/idempotency";

import { orderPath } from "./api";
import { deliveryFailureCaseSchema } from "./delivery-failure-schemas";

import type { DeliveryFailureCase } from "./delivery-failure-schemas";
import type { RedeliveryValues, WithdrawRedeliveryValues } from "./redelivery-schemas";

interface CaseRef {
  orderId: string;
  caseId: string;
  idempotencyKey?: string;
}

const casePath = (orderId: string, caseId: string, step: string) =>
  orderPath(orderId, `/delivery-failures/${encodeURIComponent(caseId)}/${step}`);

export type DecideRedeliveryInput = RedeliveryValues & CaseRef;

/** Quyết định giao lại riêng / giao kèm đợt sau trên cùng đơn. */
export async function decideRedelivery(input: DecideRedeliveryInput): Promise<DeliveryFailureCase> {
  const { orderId, caseId, idempotencyKey, ...body } = input;
  const { data } = await api.post<unknown>(
    casePath(orderId, caseId, "redelivery"),
    body,
    idempotencyRequestConfig(idempotencyKey),
  );
  return deliveryFailureCaseSchema.parse(data);
}

export type WithdrawRedeliveryInput = WithdrawRedeliveryValues & CaseRef;

/** Rút quyết định giao lại chưa release: ca về `OPEN`, xoá nguyên nhân / cách giao / phí. */
export async function withdrawRedelivery(
  input: WithdrawRedeliveryInput,
): Promise<DeliveryFailureCase> {
  const { orderId, caseId, idempotencyKey, note } = input;
  const { data } = await api.post<unknown>(
    casePath(orderId, caseId, "redelivery-withdrawal"),
    { note },
    idempotencyRequestConfig(idempotencyKey),
  );
  return deliveryFailureCaseSchema.parse(data);
}
