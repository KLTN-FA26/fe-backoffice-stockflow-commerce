/**
 * Cho giao trước khi trả (accounting plan K5, BE `HandoverGrantController`): Sale cho một đợt giao đang chặn vì tiền
 * trước giao được bàn giao (kèm lý do), hoặc huỷ trước khi đợt bàn giao. `sales-contracts:UPDATE`; khoá đơn, BE kiểm lại
 * (409 `HANDOVER_GRANT_CONFLICT`: đã cho, không có gì để huỷ, đã bàn giao hay đơn đã đóng). Không đổi tiền, phiếu thu hay
 * trạng thái đợt thanh toán. Nhật ký đọc ở `lib/references/handover-grants`.
 */

import { api } from "@/lib/api/client";
import { handoverGrantSchema } from "@/lib/references/handover-grants";

import { orderPath } from "./api";

import type { HandoverGrant } from "@/lib/references/handover-grants";

export interface HandoverGrantTarget {
  orderId: string;
  batchId: string;
}

const grantsPath = ({ orderId, batchId }: HandoverGrantTarget) =>
  orderPath(orderId, `/delivery-batches/${encodeURIComponent(batchId)}/handover-grants`);

/** `reason` đã qua `handoverGrantReasonSchema` (bắt buộc, ≤ 500 ký tự). */
export async function grantHandover(
  input: HandoverGrantTarget & { reason: string },
): Promise<HandoverGrant> {
  const { data } = await api.post<unknown>(grantsPath(input), { reason: input.reason });
  return handoverGrantSchema.parse(data);
}

export async function revokeHandover(target: HandoverGrantTarget): Promise<HandoverGrant> {
  const { data } = await api.post<unknown>(`${grantsPath(target)}/revocation`);
  return handoverGrantSchema.parse(data);
}
