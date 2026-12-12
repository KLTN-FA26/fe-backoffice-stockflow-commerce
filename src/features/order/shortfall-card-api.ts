/**
 * Thẻ "Giao thiếu N thùng" + bớt — API (hợp đồng API P7 §C; docs 17 §4.16 bước 69–73, §5.8):
 *
 *   GET  /orders/{orderId}/shortfall-cards — nhân viên xem đơn
 *   GET  /orders/shortfall-cards?status&responsibleToMe — việc chờ thực hiện của Sale
 *   POST /orders/{orderId}/shortfall-cards/{cardId}/execution `{ version }` — Sale (quyền quyết như ca giao thất bại)
 *   POST /orders/{orderId}/reductions/{reductionId}/reversal `{ reason, version }` — huỷ bớt (TT-9)
 *
 * Mọi lệnh ghi gửi kèm Idempotency-Key. Trả DTO đã parse.
 */

import { SHORTFALL_LIMITS } from "@/constants";
import { api } from "@/lib/api/client";
import { idempotencyRequestConfig } from "@/lib/api/idempotency";

import { ORDERS_PATH, orderPath } from "./api";
import { shortfallCardListSchema, shortfallCardSchema } from "./shortfall-card-schemas";

import type {
  ReductionReversalValues,
  ShortfallCard,
  ShortfallCardStatus,
} from "./shortfall-card-schemas";

export interface ListShortfallCardParams {
  status?: Exclude<ShortfallCardStatus, "UNKNOWN">;
  responsibleToMe?: boolean;
}

export async function listShortfallCards(
  params: ListShortfallCardParams,
  signal?: AbortSignal,
): Promise<ShortfallCard[]> {
  const { data } = await api.get<unknown>(`${ORDERS_PATH}/shortfall-cards`, {
    params: {
      status: params.status,
      responsibleToMe: params.responsibleToMe || undefined,
      limit: SHORTFALL_LIMITS.listLimit,
    },
    signal,
  });
  return shortfallCardListSchema.parse(data);
}

export async function listOrderShortfallCards(
  orderId: string,
  signal?: AbortSignal,
): Promise<ShortfallCard[]> {
  const { data } = await api.get<unknown>(orderPath(orderId, "/shortfall-cards"), { signal });
  return shortfallCardListSchema.parse(data);
}

interface CardRef {
  orderId: string;
  version: number | null;
  idempotencyKey?: string;
}

export type ExecuteShortfallCardInput = CardRef & { cardId: string };

/** Sale bấm "Thực hiện" hướng đã có (khách chọn / bớt chọn sẵn). */
export async function executeShortfallCard(
  input: ExecuteShortfallCardInput,
): Promise<ShortfallCard> {
  const { orderId, cardId, version, idempotencyKey } = input;
  const { data } = await api.post<unknown>(
    orderPath(orderId, `/shortfall-cards/${encodeURIComponent(cardId)}/execution`),
    { version },
    idempotencyRequestConfig(idempotencyKey),
  );
  return shortfallCardSchema.parse(data);
}

export type ReverseReductionInput = CardRef & ReductionReversalValues & { reductionId: string };

/** Huỷ bớt: hoàn nguyên số thùng dòng đơn / đợt giao và khoản giảm. BE trả bản ghi bớt — FE tải lại đơn. */
export async function reverseReduction(input: ReverseReductionInput): Promise<void> {
  const { orderId, reductionId, version, idempotencyKey, reason } = input;
  await api.post<unknown>(
    orderPath(orderId, `/reductions/${encodeURIComponent(reductionId)}/reversal`),
    { reason, version },
    idempotencyRequestConfig(idempotencyKey),
  );
}
