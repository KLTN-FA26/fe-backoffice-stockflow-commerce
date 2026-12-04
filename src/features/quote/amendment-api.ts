/**
 * Yêu cầu gộp của khách trên báo giá (flow audit 2026-12-03 §4.4, §4.5; BE `QuoteController`
 * `POST /quotes/{quoteId}/merge-asks/{requestId}/absorption|decline`, `sales-quotes:UPDATE`). Cả hai trả `QuoteResponse`:
 * gộp vào báo giá đã thành đơn thì BE gộp vào báo giá bổ sung của đơn và trả báo giá bổ sung đó.
 */

import { QUOTE_API_PATHS } from "@/constants/quote-amendments";

import { api } from "@/lib/api/client";

import { quoteDtoSchema } from "./schemas";

import type { Quote } from "./types";

export interface MergeAskInput {
  quoteId: string;
  requestId: string;
}

export async function absorbMergeAsk({
  quoteId,
  requestId,
  version,
}: MergeAskInput & { version: number }): Promise<Quote> {
  const { data } = await api.post<unknown>(QUOTE_API_PATHS.mergeAbsorption(quoteId, requestId), {
    version,
  });
  return quoteDtoSchema.parse(data);
}

export async function declineMergeAsk({
  quoteId,
  requestId,
  reason,
}: MergeAskInput & { reason: string }): Promise<Quote> {
  const { data } = await api.post<unknown>(QUOTE_API_PATHS.mergeDecline(quoteId, requestId), {
    reason: reason.trim(),
  });
  return quoteDtoSchema.parse(data);
}
