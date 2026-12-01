"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import { codedFieldErrors } from "../../delivery-failure-errors";
import {
  REDELIVERY_CODED_FIELD_ERRORS,
  REDELIVERY_FIELD_ERRORS,
  REDELIVERY_STALE_CODES,
  redeliveryErrorView,
} from "../../redelivery-errors";
import {
  REDELIVERY_FORM_DEFAULTS,
  redeliveryFeeLock,
  redeliverySchema,
} from "../../redelivery-schemas";
import { useOrderActionErrors } from "../useOrderActionErrors";

import type { useDecideRedelivery } from "../../delivery-failure-mutations";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";
import type {
  RedeliveryFormValues,
  RedeliveryMode,
  RedeliveryValues,
} from "../../redelivery-schemas";

export type RedeliveryCase = Pick<
  DeliveryFailureCase,
  | "orderId"
  | "orderNumber"
  | "caseId"
  | "failureReason"
  | "nextBatch"
  | "contractHasFailedDeliveryClause"
>;

/**
 * State + gửi của hộp thoại giao lại (§2.C). Nguyên nhân gợi ý bằng lý do hãng báo. Đổi nguyên nhân sang lý do không của
 * khách (hoặc hợp đồng không có điều khoản) → khoá phí ở 0; mở khoá → xoá ô để Sale tự nhập, không giữ số 0 cũ. Đổi
 * cách giao → bỏ gợi ý đã xem (`feeSuggestionId` chỉ gửi khi cùng cách giao + cùng đợt).
 */
export function useRedeliveryForm(
  failure: RedeliveryCase,
  initialMode: RedeliveryMode,
  mutation: ReturnType<typeof useDecideRedelivery>,
  onClose: () => void,
) {
  const nextBatchId = failure.nextBatch?.id ?? null;
  const hasClause = failure.contractHasFailedDeliveryClause;
  const initialCause = failure.failureReason === "UNKNOWN" ? "" : failure.failureReason;
  const form = useForm<RedeliveryFormValues, unknown, RedeliveryValues>({
    resolver: zodResolver(redeliverySchema({ nextBatchId, contractHasClause: hasClause })),
    mode: "onTouched",
    defaultValues: {
      ...REDELIVERY_FORM_DEFAULTS(initialMode, initialCause),
      fee: redeliveryFeeLock(initialCause, hasClause) ? "0" : "",
    },
  });
  const [mode, cause, fee, note] = useWatch({
    control: form.control,
    name: ["mode", "cause", "fee", "note"],
  });
  const lock = redeliveryFeeLock(cause, hasClause);
  const errors = useOrderActionErrors(redeliveryErrorView, REDELIVERY_STALE_CODES, onClose, {
    map: REDELIVERY_FIELD_ERRORS,
    setError: (field, message) => form.setError(field, { type: "server", message }),
  });
  const set = (name: keyof RedeliveryFormValues, value: string) =>
    form.setValue(name, value, { shouldValidate: true, shouldTouch: true });

  const submit = form.handleSubmit((values) => {
    if (!errors.beginSubmit()) return;
    errors.clearRefusal();
    const variables = { orderId: failure.orderId, caseId: failure.caseId, ...values };
    mutation.mutate(
      { ...variables, idempotencyKey: errors.idempotencyKeyFor(variables) },
      {
        onSuccess: () => {
          errors.finishAttempt();
          onClose();
        },
        onError: (error) => {
          errors.onError(error);
          // Câu riêng theo mã ràng buộc (vd `CustomerCause`) đè câu chung của ô
          for (const coded of codedFieldErrors(error, REDELIVERY_CODED_FIELD_ERRORS)) {
            form.setError(coded.field, { type: "server", message: coded.message });
          }
        },
      },
    );
  });

  return {
    values: {
      mode: (mode === "WITH_NEXT_BATCH" ? "WITH_NEXT_BATCH" : "OWN_TRIP") as RedeliveryMode,
      cause,
      fee,
      note,
    },
    lock,
    nextBatchId,
    fieldErrors: form.formState.errors,
    canSubmit: form.formState.isValid,
    refusal: errors.refusal,
    submit: () => void submit(),
    changeCause: (next: string) => {
      const nextLock = redeliveryFeeLock(next, hasClause);
      if (nextLock) set("fee", "0");
      else if (lock) set("fee", "");
      set("cause", next);
    },
    changeMode: (next: RedeliveryMode) => {
      set("mode", next);
      form.setValue("feeSuggestionId", "");
    },
    changeFee: (next: string) => set("fee", next),
    touchFee: () => void form.trigger("fee"),
    changeNote: (next: string) => set("note", next),
    seeSuggestion: (id: string) => form.setValue("feeSuggestionId", id),
  };
}
