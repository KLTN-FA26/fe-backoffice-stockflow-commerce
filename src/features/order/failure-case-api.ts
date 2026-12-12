/**
 * Ca giao thất bại — lệnh ghi P7 (hợp đồng API P7 §A; docs 17 §4.15 bước 64–67):
 *
 *   POST /orders/{orderId}/delivery-failures/{caseId}/decisions — `DecisionRequest` → `FailureCaseResponse`
 *   POST /orders/{orderId}/delivery-failures/{caseId}/decisions/{decisionId}/withdrawal — `{ reason, version }`
 *
 * Quyền: quyền quyết giao lại hiện có (`sales-order-holds:UPDATE`). Thay `/redelivery`, `/redelivery-withdrawal`,
 * `/{caseId}/cancellation`, `/delivery-failures/cancellation` (đã bỏ). Mọi lệnh ghi gửi kèm Idempotency-Key.
 */

import { api } from "@/lib/api/client";
import { idempotencyRequestConfig } from "@/lib/api/idempotency";

import { orderPath } from "./api";
import { deliveryFailureCaseSchema } from "./delivery-failure-schemas";

import type { DeliveryFailureCase } from "./delivery-failure-schemas";
import type { DecisionBody, WithdrawDecisionValues } from "./failure-case-input-schemas";

interface CaseRef {
  orderId: string;
  caseId: string;
  /** Khoá lạc quan của ca (`FailureCaseResponse.version`). */
  version: number | null;
  idempotencyKey?: string;
}

const decisionsPath = (orderId: string, caseId: string, suffix = "") =>
  orderPath(orderId, `/delivery-failures/${encodeURIComponent(caseId)}/decisions${suffix}`);

export type DecideFailureCaseInput = CaseRef & { body: DecisionBody };

export async function decideFailureCase(
  input: DecideFailureCaseInput,
): Promise<DeliveryFailureCase> {
  const { orderId, caseId, version, idempotencyKey, body } = input;
  const { data } = await api.post<unknown>(
    decisionsPath(orderId, caseId),
    { ...body, version },
    idempotencyRequestConfig(idempotencyKey),
  );
  return deliveryFailureCaseSchema.parse(data);
}

export type WithdrawFailureDecisionInput = CaseRef &
  WithdrawDecisionValues & { decisionId: string };

/** Rút quyết định giao lại trước release: ca về `OPEN`, phí đã ghi giữ nguyên. */
export async function withdrawFailureDecision(
  input: WithdrawFailureDecisionInput,
): Promise<DeliveryFailureCase> {
  const { orderId, caseId, decisionId, version, idempotencyKey, reason } = input;
  const { data } = await api.post<unknown>(
    decisionsPath(orderId, caseId, `/${encodeURIComponent(decisionId)}/withdrawal`),
    { reason, version },
    idempotencyRequestConfig(idempotencyKey),
  );
  return deliveryFailureCaseSchema.parse(data);
}
