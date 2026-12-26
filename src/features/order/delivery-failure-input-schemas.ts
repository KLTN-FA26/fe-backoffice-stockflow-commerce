/**
 * Đóng phần thất lạc — input (WF-05 Q-12, F-5): `{note, evidenceUploadId}`; ghi hoàn phí giao lại: `{refundedOn, reference,
 * note}`. Chấm dứt phần chưa giao kiểu D58 đã bỏ — P7 chấm dứt là một quyết định trên ca (`failure-case-input-schemas.ts`).
 */

import { z } from "zod";

import {
  DELIVERY_FAILURE_LIMITS,
  LOST_SHIPMENT_CLOSURE_LABELS,
  REDELIVERY_REFUND_LABELS,
} from "@/constants";
import { formatDate, todayIso } from "@/lib/format";

const LOST = LOST_SHIPMENT_CLOSURE_LABELS;
const REFUND = REDELIVERY_REFUND_LABELS.validation;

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

/**
 * Redelivery fee given back (BE `DeliveryFailureService#recordFeeRefund`): the day is today or before, and never before the
 * trip whose fee it gives back was handed over (`tripDay`, null when the goods never went out again).
 */
export function buildFeeRefundSchema(tripDay: string | null) {
  return z.object({
    refundedOn: z
      .string()
      .min(1, REFUND.dayRequired)
      .refine((day) => day <= todayIso(), REFUND.dayNotFuture)
      .refine(
        (day) => day === "" || !tripDay || day >= tripDay,
        tripDay ? REFUND.dayBeforeTrip(formatDate(tripDay)) : REFUND.dayInvalid,
      ),
    reference: z
      .string()
      .trim()
      .min(1, REFUND.referenceRequired)
      .max(DELIVERY_FAILURE_LIMITS.refundReferenceMax, REFUND.referenceTooLong),
    note: z
      .string()
      .trim()
      .max(DELIVERY_FAILURE_LIMITS.noteMax, REFUND.noteTooLong)
      .transform((note) => note || undefined),
  });
}

type FeeRefundSchema = ReturnType<typeof buildFeeRefundSchema>;
export type FeeRefundFormValues = z.input<FeeRefundSchema>;
export type FeeRefundValues = z.output<FeeRefundSchema>;
