/**
 * Đóng phần thất lạc — input (WF-05 Q-12, F-5): `{note, evidenceUploadId}`. Chấm dứt phần chưa giao kiểu D58 đã bỏ —
 * P7 chấm dứt là một quyết định trên ca (`failure-case-input-schemas.ts`).
 */

import { z } from "zod";

import { DELIVERY_FAILURE_LIMITS, LOST_SHIPMENT_CLOSURE_LABELS } from "@/constants";

const LOST = LOST_SHIPMENT_CLOSURE_LABELS;

/**
 * Đóng phần thất lạc: ghi chú 1..1000 (BE F-5) + tệp xác nhận thất lạc của bên vận chuyển BẮT BUỘC (PR-0
 * `ORDER_SHIPMENT_LOSS_EVIDENCE_REQUIRED`). `evidenceUploadId` do `useEvidenceUpload` điền khi tệp đã tải xong; "" = chưa có.
 */
export const lostClosureInputSchema = z.object({
  note: z
    .string()
    .trim()
    .min(1, LOST.noteRequired)
    .max(DELIVERY_FAILURE_LIMITS.noteMax, LOST.noteTooLong),
  evidenceUploadId: z.string().min(1, LOST.evidenceRequired),
});

export type LostClosureFormValues = z.input<typeof lostClosureInputSchema>;
export type LostClosureValues = z.output<typeof lostClosureInputSchema>;

export const LOST_CLOSURE_DEFAULTS: LostClosureFormValues = { note: "", evidenceUploadId: "" };
