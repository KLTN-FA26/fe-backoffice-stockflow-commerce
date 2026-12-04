/**
 * Hợp đồng gửi được chưa — kế hoạch 2 §A (chốt 04/12): `GET /orders/{orderId}/contract/send-readiness`, chỉ đọc, cùng
 * quyền với API đọc hợp đồng. BE dùng đúng các luật của `requireSendable`, nên chỉ câu trả lời này được khoá nút Gửi:
 * `ready = false` → khoá; đang tải / lỗi → vẫn bấm được, BE kiểm lần cuối lúc gửi.
 *
 * Lenient: `code` là chuỗi (FE chịu được mã lạ), `field` / `params` bỏ trống được (Jackson `non_null`).
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api/client";
import { omittedOrNull } from "@/lib/validation/primitives";

import { contractKeys } from "./sales-contract-queries";

export const contractSendReasonSchema = z.object({
  /** `WINDOW_MISSING`, `WINDOW_PAST`, `WINDOW_ORDER`, `CONTENT_STALE`, `TERMS_REVIEW_*`, `MERGE_ASK_PENDING`, … */
  code: z.string(),
  /** Đường dẫn ô như `fieldErrors` của BE (`deliverySchedule[1].windowStart`); null = không gắn ô nào. */
  field: omittedOrNull(z.string()),
  /** Câu theo ngôn ngữ của request (bundle BE). */
  message: z.string(),
  params: omittedOrNull(z.record(z.string(), z.unknown())),
});

export const contractSendReadinessSchema = z.object({
  ready: z.boolean(),
  reasons: z
    .array(contractSendReasonSchema)
    .nullish()
    .transform((value) => value ?? []),
});

export type ContractSendReason = z.infer<typeof contractSendReasonSchema>;
export type ContractSendReadiness = z.infer<typeof contractSendReadinessSchema>;

/** Đường API — cùng gốc `/orders/{id}/contract` với `sales-contract-api.ts`. */
export const contractReadinessPath = (orderId: string) =>
  `/orders/${encodeURIComponent(orderId)}/contract/send-readiness`;

export async function getContractSendReadiness(
  orderId: string,
  signal?: AbortSignal,
): Promise<ContractSendReadiness> {
  const { data } = await api.get<unknown>(contractReadinessPath(orderId), { signal });
  return contractSendReadinessSchema.parse(data);
}

/**
 * Key nằm dưới `contractKeys.of(orderId)` (gốc `orderKeys.all`): lưu / gửi / huỷ hợp đồng đều invalidate `orderKeys.all`,
 * nên ô "Còn thiếu" tự tải lại sau mỗi lần lưu. Không thử lại khi lỗi: lỗi chỉ có nghĩa là không khoá nút.
 */
export function useContractSendReadiness(orderId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...contractKeys.of(orderId), "send-readiness"] as const,
    queryFn: ({ signal }) => getContractSendReadiness(orderId, signal),
    enabled,
    retry: false,
  });
}

/** Gửi bị khoá đúng khi BE trả `ready = false`; chưa có câu trả lời (đang tải / lỗi) thì không khoá. */
export function readinessBlocks(readiness: ContractSendReadiness | undefined): number | null {
  if (!readiness || readiness.ready) return null;
  return Math.max(readiness.reasons.length, 1);
}

/** Lý do gắn ô của readiness (đường dẫn BE + câu), để form soạn tô ô và đếm "Còn thiếu n" từng phần; chưa có → null. */
export function readinessFieldsOf(
  data: ContractSendReadiness | undefined,
): { field: string; message: string }[] | null {
  if (!data) return null;
  return data.reasons.flatMap((reason) =>
    reason.field ? [{ field: reason.field, message: reason.message }] : [],
  );
}
