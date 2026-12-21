/**
 * Phí của khách do Kế toán nhập — API (HOP-DONG-API-L6 §D, §E; quyết định chủ dự án 18/12/2026):
 *
 *   GET  /orders/delivery-failures/fees-pending?limit — `sales-redelivery-fees:READ` → `DeliveryFailureCaseResponse[]`
 *   POST /orders/{id}/delivery-failures/{caseId}/decisions/{decisionId}/fee `{amount, version}` — `…:CREATE`
 *   GET  /orders/address-changes/surcharges-pending?limit — `sales-address-change-fees:READ` → `SurchargeView[]`
 *   POST /orders/{id}/address-changes/{changeId}/surcharge `{amount}` — `…:CREATE` → `SurchargeView`
 *
 * Danh sách không phân trang, cũ nhất trước, tối đa 200. Lệnh ghi gửi Idempotency-Key.
 */

import { api } from "@/lib/api/client";
import { idempotencyRequestConfig } from "@/lib/api/idempotency";

import { ORDERS_PATH, orderPath } from "./api";
import {
  deliveryFailureCaseListSchema,
  deliveryFailureCaseSchema,
} from "./delivery-failure-schemas";
import { surchargeViewListSchema, surchargeViewSchema } from "./fee-entry-schemas";

import type { DeliveryFailureCase } from "./delivery-failure-schemas";
import type { SurchargeView } from "./fee-entry-schemas";

export async function listRedeliveryFeesPending(
  limit: number,
  signal?: AbortSignal,
): Promise<DeliveryFailureCase[]> {
  const { data } = await api.get<unknown>(`${ORDERS_PATH}/delivery-failures/fees-pending`, {
    params: { limit },
    signal,
  });
  return deliveryFailureCaseListSchema.parse(data);
}

export interface EnterRedeliveryFeeInput {
  orderId: string;
  caseId: string;
  decisionId: string;
  /** VND trước thuế, số nguyên, 0 được. */
  amount: number;
  /** Khoá lạc quan của ca. */
  version: number | null;
  idempotencyKey?: string;
}

export async function enterRedeliveryFee(
  input: EnterRedeliveryFeeInput,
): Promise<DeliveryFailureCase> {
  const { orderId, caseId, decisionId, amount, version, idempotencyKey } = input;
  const { data } = await api.post<unknown>(
    orderPath(
      orderId,
      `/delivery-failures/${encodeURIComponent(caseId)}/decisions/${encodeURIComponent(decisionId)}/fee`,
    ),
    { amount, version },
    idempotencyRequestConfig(idempotencyKey),
  );
  return deliveryFailureCaseSchema.parse(data);
}

export async function listAddressSurchargesPending(
  limit: number,
  signal?: AbortSignal,
): Promise<SurchargeView[]> {
  const { data } = await api.get<unknown>(`${ORDERS_PATH}/address-changes/surcharges-pending`, {
    params: { limit },
    signal,
  });
  return surchargeViewListSchema.parse(data);
}

export interface EnterAddressSurchargeInput {
  orderId: string;
  changeId: string;
  amount: number;
  idempotencyKey?: string;
}

export async function enterAddressSurcharge(
  input: EnterAddressSurchargeInput,
): Promise<SurchargeView> {
  const { orderId, changeId, amount, idempotencyKey } = input;
  const { data } = await api.post<unknown>(
    orderPath(orderId, `/address-changes/${encodeURIComponent(changeId)}/surcharge`),
    { amount },
    idempotencyRequestConfig(idempotencyKey),
  );
  return surchargeViewSchema.parse(data);
}
