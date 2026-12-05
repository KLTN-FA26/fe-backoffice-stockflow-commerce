/**
 * Cho giao trước khi trả (accounting plan K5) — nhật ký đọc chung của hai feature không import chéo nhau: trang đơn
 * (`order`: chip "Giao trước · chưa thu" trên đợt giao) và khu đợt thanh toán (`payment`: tab "Cho giao trước" của Kế
 * toán). BE `HandoverGrantController`: `GET /orders/{orderId}/handover-grants` (một đơn) và `GET /handover-grants` (mọi
 * đơn), phân trang `page` / `size`, cho phép mới nhất trước, `payment-installments:READ`. Một lần cho phép chỉ mở cổng
 * bàn giao của ĐÚNG đợt giao đó: tiền vẫn nợ, các đợt thanh toán vẫn chưa thu, không phải phiếu thu hay duyệt tín dụng.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api/client";
import { bePageSchema } from "@/lib/api/page-schema";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { omittedOrNull } from "@/lib/validation/primitives";

/**
 * BE `HandoverGrantService.GrantView` (danh sách, và phản hồi của cho / huỷ): kèm số đơn, số đợt giao và cửa sổ giao,
 * tên người cho / người huỷ; `live` = còn hiệu lực (chưa huỷ). Id tài khoản giữ để so với người đang xem, không hiện.
 */
export const handoverGrantSchema = z.object({
  id: z.string(),
  orderId: z.string(),
  orderNumber: omittedOrNull(z.string()),
  batchId: z.string(),
  batchSeq: omittedOrNull(z.number().int()),
  batchWindowStart: omittedOrNull(z.string()),
  batchWindowEnd: omittedOrNull(z.string()),
  reason: z.string(),
  grantedBy: z.string(),
  grantedByName: omittedOrNull(z.string()),
  grantedAt: z.string(),
  revokedBy: omittedOrNull(z.string()),
  revokedByName: omittedOrNull(z.string()),
  revokedAt: omittedOrNull(z.string()),
  live: z.boolean(),
});
export const handoverGrantPageSchema = bePageSchema(handoverGrantSchema);
export type HandoverGrantPage = z.infer<typeof handoverGrantPageSchema>;
export type HandoverGrant = z.infer<typeof handoverGrantSchema>;

export interface HandoverGrantParams {
  /** Vắng = mọi đơn (nhật ký của Kế toán). */
  orderId?: string;
  page: number;
  /** BE trả 400 khi quá `HANDOVER_GRANT_MAX_PAGE_SIZE`. */
  size: number;
}

export const handoverGrantKeys = {
  all: ["handover-grants"] as const,
  list: (params: HandoverGrantParams) => [...handoverGrantKeys.all, params] as const,
};

export async function listHandoverGrants(
  { orderId, page, size }: HandoverGrantParams,
  signal?: AbortSignal,
): Promise<HandoverGrantPage> {
  const path = orderId
    ? `/orders/${encodeURIComponent(orderId)}/handover-grants`
    : "/handover-grants";
  const { data } = await api.get<unknown>(path, { params: { page, size }, signal });
  return handoverGrantPageSchema.parse(data);
}

export function useHandoverGrants(params: HandoverGrantParams, enabled: boolean) {
  return useQuery({
    queryKey: handoverGrantKeys.list(params),
    queryFn: ({ signal }) => listHandoverGrants(params, signal),
    enabled,
    ...QUERY_TIMES.list,
  });
}

/**
 * Lần cho phép còn hiệu lực của một đợt giao: theo id BE gắn trên đợt (`handoverGrantId`) nếu có, không thì lần `live`
 * của đợt; một đợt có nhiều nhất một (BE: chỉ mục duy nhất từng phần).
 */
export function liveGrantOf(
  grants: readonly HandoverGrant[] | undefined,
  batchId: string,
  grantId?: string | null,
): HandoverGrant | undefined {
  if (grantId) return grants?.find((grant) => grant.id === grantId);
  return grants?.find((grant) => grant.batchId === batchId && grant.live);
}
