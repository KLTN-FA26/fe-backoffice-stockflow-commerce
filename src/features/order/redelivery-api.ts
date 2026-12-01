/**
 * Giao lại hàng hoàn — API (BE `DeliveryFailureController`, D58; docs 17 §4.15 bước 63–65):
 *
 *   POST /orders/{orderId}/delivery-failures/{caseId}/redelivery
 *        {mode, travelsWithBatchId?, cause, redeliveryFee, feeSuggestionId?, note} — sales-order-holds:UPDATE
 *   POST /orders/{orderId}/delivery-failures/{caseId}/redelivery-withdrawal {note} — sales-order-holds:UPDATE
 *   POST /orders/{orderId}/delivery-failures/{caseId}/redelivery-fee-suggestions {mode, travelsWithBatchId?}
 *        — sales-order-holds:UPDATE; chạy vài giây (bộ xếp xe) và GHI một dòng mỗi lần gọi
 *   GET  /orders/{orderId}/delivery-failures/{caseId}/redelivery-fee-suggestions — sales-orders:READ, mới nhất trước
 *
 * Mọi lệnh ghi gửi kèm Idempotency-Key. Trả `DeliveryFailureCase` / `RedeliveryFeeSuggestion` đã parse.
 */

import { api } from "@/lib/api/client";
import { idempotencyRequestConfig } from "@/lib/api/idempotency";

import { orderPath } from "./api";
import { deliveryFailureCaseSchema } from "./delivery-failure-schemas";
import {
  redeliveryFeeSuggestionListSchema,
  redeliveryFeeSuggestionSchema,
} from "./redelivery-schemas";

import type { DeliveryFailureCase } from "./delivery-failure-schemas";
import type {
  RedeliveryFeeSuggestion,
  RedeliveryMode,
  RedeliveryValues,
  WithdrawRedeliveryValues,
} from "./redelivery-schemas";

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

export interface SuggestRedeliveryFeeInput extends CaseRef {
  mode: RedeliveryMode;
  /** BẮT BUỘC với `WITH_NEXT_BATCH` (= `nextBatch.id`); thiếu thì BE trả 409 DELIVERY_BATCH_NOT_NEXT, không phải 400. */
  travelsWithBatchId?: string;
}

/** Ước lượng phí giao lại (chi phí nội bộ, chưa VAT) — chỉ gọi khi Sale bấm "Gợi ý phí". */
export async function suggestRedeliveryFee(
  input: SuggestRedeliveryFeeInput,
): Promise<RedeliveryFeeSuggestion> {
  const { orderId, caseId, idempotencyKey, mode, travelsWithBatchId } = input;
  const body = travelsWithBatchId ? { mode, travelsWithBatchId } : { mode };
  const { data } = await api.post<unknown>(
    casePath(orderId, caseId, "redelivery-fee-suggestions"),
    body,
    idempotencyRequestConfig(idempotencyKey),
  );
  return redeliveryFeeSuggestionSchema.parse(data);
}

/** Lịch sử gợi ý phí của ca, mới nhất trước. */
export async function listRedeliveryFeeSuggestions(
  orderId: string,
  caseId: string,
  signal?: AbortSignal,
): Promise<RedeliveryFeeSuggestion[]> {
  const { data } = await api.get<unknown>(casePath(orderId, caseId, "redelivery-fee-suggestions"), {
    signal,
  });
  return redeliveryFeeSuggestionListSchema.parse(data);
}
