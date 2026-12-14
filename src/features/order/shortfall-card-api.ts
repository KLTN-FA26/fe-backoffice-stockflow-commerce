/**
 * Thẻ "Giao thiếu N thùng" — API (hợp đồng API P7 §C, P8 §L1; docs 17 §4.16 bước 69–73, §5.8):
 *
 *   GET  /orders/{orderId}/shortfall-cards — nhân viên xem đơn
 *   GET  /orders/shortfall-cards?status&responsibleToMe — việc của Sale (SENT: chờ chọn hướng; ANSWERED: chờ thực hiện)
 *   POST /orders/{orderId}/shortfall-cards/{cardId}/execution `{ version, choice?, targetBatchId? }` — Sale chọn + thực
 *        hiện trong một lệnh (GT-43; quyền quyết như ca giao thất bại)
 *
 * GT-43 bỏ `POST /orders/{orderId}/reductions/{reductionId}/reversal` (huỷ bớt) — bớt là cuối cùng.
 * Mọi lệnh ghi gửi kèm Idempotency-Key. Trả DTO đã parse.
 */

import { SHORTFALL_LIMITS } from "@/constants";
import { api } from "@/lib/api/client";
import { idempotencyRequestConfig } from "@/lib/api/idempotency";

import { ORDERS_PATH, orderPath } from "./api";
import { shortfallCardListSchema, shortfallCardSchema } from "./shortfall-card-schemas";

import type { ShortfallCard, ShortfallCardStatus, ShortfallChoice } from "./shortfall-card-schemas";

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

export interface ExecuteShortfallCardInput {
  orderId: string;
  cardId: string;
  version: number | null;
  /** Bắt buộc trên thẻ SENT; vắng trên thẻ ANSWERED (thực hiện như đã chọn sẵn). */
  choice?: ShortfallChoice;
  /** Chỉ với MAKE_UP_WITH_NEXT_BATCH: đúng `options[].targetBatchId` của hướng đó. */
  targetBatchId?: string;
  idempotencyKey?: string;
}

/** Sale chọn hướng và thực hiện (thẻ SENT), hoặc thực hiện hướng đã chọn sẵn (thẻ ANSWERED). Cuối cùng — GT-43. */
export async function executeShortfallCard(
  input: ExecuteShortfallCardInput,
): Promise<ShortfallCard> {
  const { orderId, cardId, version, choice, targetBatchId, idempotencyKey } = input;
  const body = {
    version,
    ...(choice ? { choice } : {}),
    ...(targetBatchId ? { targetBatchId } : {}),
  };
  const { data } = await api.post<unknown>(
    orderPath(orderId, `/shortfall-cards/${encodeURIComponent(cardId)}/execution`),
    body,
    idempotencyRequestConfig(idempotencyKey),
  );
  return shortfallCardSchema.parse(data);
}
