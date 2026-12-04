/**
 * Hợp đồng gửi được chưa — kế hoạch 2 §A (chốt 04/12): `GET /orders/{orderId}/contract/send-readiness`, chỉ đọc, cùng
 * quyền với API đọc hợp đồng. BE dùng đúng các luật của `requireSendable`, nên chỉ câu trả lời này được khoá nút Gửi:
 * `ready = false` → khoá; đang tải / lỗi → vẫn bấm được, BE kiểm lần cuối lúc gửi.
 *
 * Lenient: `code` là chuỗi (FE chịu được mã lạ), `field` / `params` bỏ trống được (Jackson `non_null`).
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";

import { api } from "@/lib/api/client";
import { omittedOrNull } from "@/lib/validation/primitives";

import { contractKeys } from "./sales-contract-queries";

export const contractSendReasonSchema = z.object({
  /** BE `SendBlocker.code` — xem `CONTRACT_READINESS_CODES`; mã lạ vẫn nhận (hiện câu của BE). */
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
 * nên ô "Còn thiếu" tự tải lại sau mỗi lần lưu. Key kèm id + version của hợp đồng đang xem: huỷ rồi lập lại (hay bản
 * mới) là một câu hỏi mới — câu trả lời lỗi của hợp đồng cũ (404 lúc vừa huỷ) không treo "Chưa kiểm được" trên bản mới.
 * Không thử lại khi lỗi: lỗi chỉ có nghĩa là không khoá nút.
 */
export function useContractSendReadiness(
  orderId: string,
  contract: { id: string; version: number } | null,
  enabled: boolean,
) {
  return useQuery({
    queryKey: [
      ...contractKeys.of(orderId),
      "send-readiness",
      contract?.id ?? null,
      contract?.version ?? null,
    ] as const,
    queryFn: ({ signal }) => getContractSendReadiness(orderId, signal),
    enabled: enabled && !!contract,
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
    reason.field ? [{ field: reason.field, message: readinessFieldText(reason) }] : [],
  );
}

const REASON = CONTRACT_DRAFTING_LABELS.readiness.reasons;

const paramText = (reason: ContractSendReason, key: string): string | null => {
  const value = reason.params?.[key];
  return typeof value === "string" && value ? value : null;
};
const paramNumber = (reason: ContractSendReason, key: string): number | null => {
  const value = reason.params?.[key];
  return typeof value === "number" && Number.isInteger(value) ? value : null;
};

/**
 * Nhãn ngắn của một lý do theo `code` + `params` của BE (`SendBlocker`, PR #622): `WINDOW_*` đọc `params.batch` (đếm từ 1),
 * `CONTENT_STALE` đọc `params.reason` (`UNSCHEDULED_LINES` | `PLAN_TOTAL_MISMATCH`), `SUPPLEMENT_OPEN` đọc
 * `params.quoteNumber`. Mã lạ → câu của BE.
 */
export function readinessReasonText(reason: ContractSendReason): string {
  switch (reason.code) {
    case "NOT_YOUR_CUSTOMER":
    case "MERGE_ASK_PENDING":
    case "NOT_DRAFT":
    case "CREDIT_REVIEW_PENDING":
    case "TERMS_REVIEW_PENDING":
    case "TERMS_REVIEW_REQUIRED":
    case "ORDER_NOT_DRAFT":
    case "CUSTOMER_NOT_ACTIVE":
    case "CREDIT_NOT_APPROVED":
      return REASON[reason.code];
    case "SUPPLEMENT_OPEN":
      return REASON.SUPPLEMENT_OPEN(paramText(reason, "quoteNumber"));
    case "CONTENT_STALE": {
      const why = paramText(reason, "reason");
      return why === "UNSCHEDULED_LINES" || why === "PLAN_TOTAL_MISMATCH"
        ? REASON[why]
        : REASON.CONTENT_STALE;
    }
    case "WINDOW_MISSING":
    case "WINDOW_PAST":
      return REASON[reason.code](paramNumber(reason, "batch"));
    default:
      return reason.message;
  }
}

/** Câu dưới chính ô đó: ô đã nằm trong "Đợt n" nên bỏ số đợt ("Chưa có hạn giao"). */
export function readinessFieldText(reason: ContractSendReason): string {
  return reason.code === "WINDOW_MISSING" || reason.code === "WINDOW_PAST"
    ? REASON[reason.code](null)
    : readinessReasonText(reason);
}
