/**
 * Ca giao thất bại — input "Ghi quyết định" (`DecisionRequest`, hợp đồng API P7 §A) và "Rút quyết định". Form giữ chữ
 * (ô tiền là chuỗi số), schema dựng theo ca đang mở (`failureDecisionSchema(context)`) vì ô nào bắt buộc tuỳ quyết định,
 * nhóm lỗi, hạn trả lời và điều khoản hợp đồng. Mọi luật BE kiểm lại.
 */

import { z } from "zod";

import {
  FAILURE_CASE_LABELS,
  FAILURE_CASE_LIMITS,
  FAILURE_DECISIONS,
  FAILURE_FAULT_GROUPS,
  FEE_BEARERS,
  TERMINATION_BASES,
} from "@/constants";

import { decisionsFor, isRedeliveryDecision } from "./failure-case-lifecycle";

import type { DeliveryFailureCase } from "./delivery-failure-schemas";

const V = FAILURE_CASE_LABELS.validation;
const DIGITS = /^\d+$/;

const orBlank = <T extends readonly [string, ...string[]]>(values: T) =>
  z.union([z.enum(values), z.literal("")]);

export const failureDecisionFormSchema = z.object({
  faultGroup: orBlank(FAILURE_FAULT_GROUPS),
  basisNote: z.string(),
  decision: orBlank(FAILURE_DECISIONS),
  travelsWithBatchId: z.string(),
  addressAmendmentId: z.string(),
  terminationBasis: orBlank(TERMINATION_BASES),
  redeliveryFee: z.string(),
  cancellationFee: z.string(),
  cancellationFeeBearer: orBlank(FEE_BEARERS),
});
export type FailureDecisionFormValues = z.infer<typeof failureDecisionFormSchema>;

export const FAILURE_DECISION_DEFAULTS: FailureDecisionFormValues = {
  faultGroup: "",
  basisNote: "",
  decision: "",
  travelsWithBatchId: "",
  addressAmendmentId: "",
  terminationBasis: "",
  redeliveryFee: "",
  cancellationFee: "",
  cancellationFeeBearer: "",
};

/** Ngữ cảnh của ca lấy từ `FailureCaseResponse` (+ điều khoản giao thất bại của hợp đồng, vắng = có). */
export type FailureDecisionContext = Pick<
  DeliveryFailureCase,
  | "status"
  | "legacy"
  | "allowedDecisions"
  | "goodsBack"
  | "nextBatches"
  | "addressAmendments"
  | "overdue"
  | "contractHasFailedDeliveryClause"
>;

/** Phí giao lại > 0 chỉ khi do khách VÀ hợp đồng có điều khoản giao thất bại (docs 17 §4.15 bước 65, 14 BR-37). */
export const redeliveryFeeLocked = (
  context: Pick<FailureDecisionContext, "contractHasFailedDeliveryClause">,
  faultGroup: string,
): string | null =>
  faultGroup === "SELLER"
    ? FAILURE_CASE_LABELS.dialog.feeLockedSeller
    : context.contractHasFailedDeliveryClause
      ? null
      : FAILURE_CASE_LABELS.dialog.feeLockedNoClause;

const issue = (ctx: z.RefinementCtx, path: string, message: string) =>
  ctx.addIssue({ code: "custom", path: [path], message });

/** Body `DecisionRequest` (không gồm `version` — api gắn). Chỉ gửi ô của quyết định đã chọn. */
export function toDecisionBody(values: FailureDecisionFormValues) {
  const decision = values.decision;
  return {
    faultGroup: values.faultGroup,
    basisNote: values.basisNote.trim(),
    decision,
    ...(decision === "REDELIVER_WITH_NEXT_BATCH"
      ? { travelsWithBatchId: values.travelsWithBatchId }
      : {}),
    ...(decision === "REDELIVER_NEW_ADDRESS"
      ? { addressAmendmentId: values.addressAmendmentId }
      : {}),
    ...(isRedeliveryDecision(decision) ? { redeliveryFee: Number(values.redeliveryFee) } : {}),
    ...(decision === "TERMINATE"
      ? {
          terminationBasis: values.terminationBasis,
          cancellationFee: Number(values.cancellationFee),
          ...(Number(values.cancellationFee) > 0
            ? { cancellationFeeBearer: values.cancellationFeeBearer }
            : {}),
        }
      : {}),
  };
}
export type DecisionBody = ReturnType<typeof toDecisionBody>;

/** Luật của hộp thoại theo ca (docs 17 §4.15 bước 64–66). */
export function failureDecisionSchema(context: FailureDecisionContext) {
  return failureDecisionFormSchema
    .superRefine((form, ctx) => {
      // GT-1: Sale ghi nhóm lỗi kèm ghi chú căn cứ cho mọi quyết định
      if (!form.faultGroup) issue(ctx, "faultGroup", V.faultGroupRequired);
      const note = form.basisNote.trim();
      if (!note) issue(ctx, "basisNote", V.basisRequired);
      else if (note.length > FAILURE_CASE_LIMITS.basisNoteMax) {
        issue(ctx, "basisNote", V.basisTooLong);
      }
      if (!form.decision) {
        issue(ctx, "decision", V.decisionRequired);
        return;
      }
      // Bước 64: do bên bán chỉ 1 / 2 / 3; giao lại chỉ khi hàng đã nhập kho; đợt cuối không có (2)
      if (form.faultGroup && !decisionsFor(context, form.faultGroup).includes(form.decision)) {
        issue(ctx, "decision", V.decisionNotAllowed);
      }
      // BR-42: đợt giao kèm phải là đợt sau BE cho (chưa release, cùng kho, cùng địa chỉ)
      if (
        form.decision === "REDELIVER_WITH_NEXT_BATCH" &&
        !context.nextBatches.some((batch) => batch.deliveryBatchId === form.travelsWithBatchId)
      ) {
        issue(ctx, "travelsWithBatchId", V.nextBatchRequired);
      }
      // Bước 64 (3) — 14 BR-35: phụ lục đổi địa chỉ phải đã có hiệu lực
      if (
        form.decision === "REDELIVER_NEW_ADDRESS" &&
        !context.addressAmendments.some((entry) => entry.amendmentId === form.addressAmendmentId)
      ) {
        issue(ctx, "addressAmendmentId", V.amendmentRequired);
      }
      if (isRedeliveryDecision(form.decision)) refineRedeliveryFee(form, context, ctx);
      if (form.decision === "TERMINATE") refineTermination(form, context, ctx);
    })
    .transform(toDecisionBody);
}

/** Bước 65 (GT-5): phí số nguyên VND ≥ 0, chưa thuế; > 0 chỉ khi do khách và hợp đồng có điều khoản. */
function refineRedeliveryFee(
  form: FailureDecisionFormValues,
  context: FailureDecisionContext,
  ctx: z.RefinementCtx,
) {
  const fee = form.redeliveryFee.trim();
  if (!fee) return issue(ctx, "redeliveryFee", V.feeRequired);
  if (!DIGITS.test(fee) || fee.length > FAILURE_CASE_LIMITS.feeMaxDigits) {
    return issue(ctx, "redeliveryFee", V.feeInvalid);
  }
  if (Number(fee) > 0 && redeliveryFeeLocked(context, form.faultGroup) !== null) {
    issue(ctx, "redeliveryFee", V.feeMustBeZero);
  }
}

/** Bước 64 (5), 66: căn cứ bắt buộc; `NOTICE` chỉ khi đã quá hạn trả lời; phí huỷ ≥ 0, > 0 thì có bên chịu phí (D50). */
function refineTermination(
  form: FailureDecisionFormValues,
  context: FailureDecisionContext,
  ctx: z.RefinementCtx,
) {
  if (!form.terminationBasis) issue(ctx, "terminationBasis", V.basisChoiceRequired);
  else if (form.terminationBasis === "NOTICE" && !context.overdue) {
    issue(ctx, "terminationBasis", V.noticeTooEarly);
  }
  const fee = form.cancellationFee.trim();
  if (!DIGITS.test(fee) || fee.length > FAILURE_CASE_LIMITS.feeMaxDigits) {
    issue(ctx, "cancellationFee", V.feeInvalid);
  } else if (Number(fee) > 0 && !form.cancellationFeeBearer) {
    issue(ctx, "cancellationFeeBearer", V.feeBearerRequired);
  }
}

/** Rút quyết định: `{ reason }` (+ `version` do api gắn). */
export const withdrawDecisionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, V.reasonRequired)
    .max(FAILURE_CASE_LIMITS.withdrawReasonMax, V.reasonTooLong),
});
export type WithdrawDecisionValues = z.infer<typeof withdrawDecisionSchema>;
