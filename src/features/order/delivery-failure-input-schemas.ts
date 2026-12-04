/**
 * Lô hàng hoàn về — input của chấm dứt phần chưa giao và đóng phần thất lạc (WF-05, D58; docs 17 §4.15 bước 66, §5.7).
 *
 * Chấm dứt (BE `DeliveryFailureCaseRequests.Cancellation`): `{note, agreedFee?, feeBearer?, cause?, basis?,
 * otherCauses?}`. Ô nào bắt buộc tuỳ ca đang mở hộp thoại, nên schema dựng theo ngữ cảnh (`cancelUndeliveredSchema`):
 * - `cause` bắt buộc khi ca `OPEN` (ca `REDELIVERY` giữ nguyên nhân lúc quyết giao lại — BE bỏ qua);
 * - `basis` bắt buộc trừ bản ghi `OPEN` lạc (đơn không còn nợ hàng của lô);
 * - `otherCauses` có một nguyên nhân cho MỖI ca `OPEN` khác của đơn (BE 400 field `otherCauses` khi thiếu);
 * - bản ghi lạc không giữ phí (BE 400 khi `agreedFee` > 0).
 * Đóng phần thất lạc: `{note, evidenceUploadId}` (Q-12, F-5).
 */

import { z } from "zod";

import {
  DELIVERY_FAILURE_LABELS,
  DELIVERY_FAILURE_LIMITS,
  FEE_BEARER_LABELS,
  LOST_SHIPMENT_CLOSURE_LABELS,
  ORDER_DELIVERY_FAILURE_REASONS,
  REDELIVERY_LABELS,
  TERMINATION_BASES,
} from "@/constants";

import { feeBearerSchema } from "./input-schemas";

const V = DELIVERY_FAILURE_LABELS.validation;
const T = REDELIVERY_LABELS.termination;

const note = z
  .string()
  .trim()
  .min(1, V.noteRequired)
  .max(DELIVERY_FAILURE_LIMITS.noteMax, V.noteTooLong);

/** Ô tiền dạng chữ → số nguyên VND > 0 (BE `@DecimalMin(0, exclusive) @Digits(fraction = 0)`). */
const wholeVnd = (message: string) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, message)
    .transform(Number)
    .refine((value) => value > 0, message);

const causeSchema = z.enum(ORDER_DELIVERY_FAILURE_REASONS);
const basisSchema = z.enum(TERMINATION_BASES);

export type DeliveryFailureCause = z.infer<typeof causeSchema>;
export type TerminationBasis = z.infer<typeof basisSchema>;

/** Ngữ cảnh của hộp thoại chấm dứt — do khối ca tính từ dữ liệu BE (`terminationContext`). */
export interface TerminationContext {
  /** Ca đang mở là `OPEN` → phải ghi nguyên nhân thực tế. */
  needsCause: boolean;
  /** Bản ghi lạc → không cần căn cứ, không giữ phí. */
  strayRecord: boolean;
  /** Mã các ca `OPEN` khác của đơn (kể cả ca hàng đang về). */
  otherOpenCaseIds: readonly string[];
}

/** Ô form (chuỗi, "" = chưa chọn — không chọn sẵn). */
export const cancelUndeliveredFormSchema = z.object({
  note: z.string(),
  withFee: z.boolean(),
  feeAmount: z.string(),
  feeReason: z.string(),
  feeDetail: z.string(),
  /** D50: "" = chưa chọn; bắt buộc khi giữ phí, không mặc định. */
  feeBearer: z.string(),
  cause: z.string(),
  basis: z.string(),
  otherCauses: z.record(z.string(), z.string()),
});

export type CancelUndeliveredFormValues = z.infer<typeof cancelUndeliveredFormSchema>;

export interface CancelUndeliveredValues {
  note: string;
  agreedFee?: { amount: number; reason: string; detail: string };
  feeBearer?: z.infer<typeof feeBearerSchema>;
  cause?: DeliveryFailureCause;
  basis?: TerminationBasis;
  otherCauses?: Record<string, DeliveryFailureCause>;
}

export const CANCEL_UNDELIVERED_DEFAULTS: CancelUndeliveredFormValues = {
  note: "",
  withFee: false,
  feeAmount: "",
  feeReason: "",
  feeDetail: "",
  feeBearer: "",
  cause: "",
  basis: "",
  otherCauses: {},
};

type Ctx = z.RefinementCtx;

function agreedFeeOf(value: CancelUndeliveredFormValues, ctx: Ctx) {
  const amount = wholeVnd(V.feeInvalid).safeParse(value.feeAmount);
  const reason = value.feeReason.trim();
  const detail = value.feeDetail.trim();
  if (!amount.success) ctx.addIssue({ code: "custom", path: ["feeAmount"], message: V.feeInvalid });
  if (reason === "" || reason.length > DELIVERY_FAILURE_LIMITS.feeReasonMax) {
    ctx.addIssue({ code: "custom", path: ["feeReason"], message: V.feeReasonRequired });
  }
  if (detail === "" || detail.length > DELIVERY_FAILURE_LIMITS.feeDetailMax) {
    ctx.addIssue({ code: "custom", path: ["feeDetail"], message: V.feeDetailRequired });
  }
  const bearer = feeBearerSchema.safeParse(value.feeBearer);
  if (!bearer.success) {
    ctx.addIssue({ code: "custom", path: ["feeBearer"], message: FEE_BEARER_LABELS.required });
  }
  if (!amount.success || !bearer.success) return null;
  return { agreedFee: { amount: amount.data, reason, detail }, feeBearer: bearer.data };
}

function otherCausesOf(
  value: CancelUndeliveredFormValues,
  ids: readonly string[],
  ctx: Ctx,
): Record<string, DeliveryFailureCause> | null {
  const result: Record<string, DeliveryFailureCause> = {};
  for (const id of ids) {
    const parsed = causeSchema.safeParse(value.otherCauses[id]);
    if (!parsed.success) {
      ctx.addIssue({ code: "custom", path: ["otherCauses", id], message: T.otherCausesRequired });
      return null;
    }
    result[id] = parsed.data;
  }
  return result;
}

/** Schema của hộp thoại chấm dứt theo ngữ cảnh ca (D58; BE `DeliveryFailureService.cancel`). */
export function cancelUndeliveredSchema(context: TerminationContext) {
  return cancelUndeliveredFormSchema.transform((value, ctx): CancelUndeliveredValues => {
    const noteResult = note.safeParse(value.note);
    if (!noteResult.success) {
      const message = noteResult.error.issues[0]?.message ?? V.noteRequired;
      ctx.addIssue({ code: "custom", path: ["note"], message });
    }
    const cause = causeSchema.safeParse(value.cause);
    if (context.needsCause && !cause.success) {
      ctx.addIssue({ code: "custom", path: ["cause"], message: T.causeRequired });
    }
    const basis = basisSchema.safeParse(value.basis);
    if (!context.strayRecord && !basis.success) {
      ctx.addIssue({ code: "custom", path: ["basis"], message: T.basisRequired });
    }
    const others = otherCausesOf(value, context.otherOpenCaseIds, ctx);
    // Bản ghi lạc: BE 400 khi giữ phí — không gửi phí dù ô còn bật
    const fee = value.withFee && !context.strayRecord ? agreedFeeOf(value, ctx) : undefined;
    if (!noteResult.success || fee === null || others === null) return z.NEVER;
    if (context.needsCause && !cause.success) return z.NEVER;
    if (!context.strayRecord && !basis.success) return z.NEVER;
    return {
      note: noteResult.data,
      ...(fee ?? {}),
      ...(context.needsCause && cause.success ? { cause: cause.data } : {}),
      ...(basis.success && !context.strayRecord ? { basis: basis.data } : {}),
      ...(context.otherOpenCaseIds.length > 0 ? { otherCauses: others } : {}),
    };
  });
}

/* ── Đóng phần thất lạc (Q-12, F-5) ────────────────────────────────── */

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
