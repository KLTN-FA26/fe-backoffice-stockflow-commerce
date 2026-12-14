"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import {
  FAILURE_DECISION_FIELD_ERRORS,
  FAILURE_DECISION_STALE_CODES,
  deliveryFailureErrorView,
} from "../../delivery-failure-errors";
import {
  FAILURE_DECISION_DEFAULTS,
  failureDecisionSchema,
  redeliveryFeeLocked,
} from "../../failure-case-input-schemas";
import { decisionsFor, isRedeliveryDecision } from "../../failure-case-lifecycle";
import { useOrderActionErrors } from "../useOrderActionErrors";

import type { useDecideFailureCase } from "../../delivery-failure-mutations";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";
import type { DecisionBody, FailureDecisionFormValues } from "../../failure-case-input-schemas";

/** Ô giá trị tự do (chuỗi) — đặt bằng `set`; ô chọn từ danh sách có hàm đổi riêng (giữ kiểu literal của RHF). */
export type DecisionTextField =
  "basisNote" | "travelsWithBatchId" | "addressAmendmentId" | "redeliveryFee" | "cancellationFee";

/**
 * State + gửi của hộp thoại "Ghi quyết định" (docs 17 §4.15 bước 64–66). Nhóm lỗi Sale chọn lọc danh sách quyết định
 * (`decisionsFor`); đổi nhóm sang "do bên bán" (hoặc hợp đồng không có điều khoản) → khoá phí giao lại ở 0; đổi quyết định
 * khiến ô cũ không còn nghĩa thì xoá giá trị cũ, không gửi.
 */
export function useFailureDecisionForm(
  failure: DeliveryFailureCase,
  mutation: ReturnType<typeof useDecideFailureCase>,
  onClose: () => void,
) {
  const form = useForm<FailureDecisionFormValues, unknown, DecisionBody>({
    resolver: zodResolver(failureDecisionSchema(failure)),
    mode: "onTouched",
    defaultValues: {
      ...FAILURE_DECISION_DEFAULTS,
      // Giữ nhóm lỗi của lần quyết trước (ca quay lại sau giao lại thất bại — GT-30), Sale đổi được
      faultGroup: failure.faultGroup ?? "",
    },
  });
  const values: FailureDecisionFormValues = {
    ...FAILURE_DECISION_DEFAULTS,
    ...useWatch({ control: form.control }),
  };
  const { faultGroup, decision } = values;
  const feeLock = redeliveryFeeLocked(failure, faultGroup);
  const errors = useOrderActionErrors(
    (error) => deliveryFailureErrorView(error, "decide"),
    FAILURE_DECISION_STALE_CODES,
    onClose,
    {
      map: FAILURE_DECISION_FIELD_ERRORS,
      setError: (field, message) => form.setError(field, { type: "server", message }),
    },
  );
  const touched = { shouldValidate: true, shouldTouch: true } as const;
  /** Ô chữ / số (giá trị là chuỗi tự do). */
  const set = (name: DecisionTextField, value: string) => form.setValue(name, value, touched);

  const submit = form.handleSubmit((body) => {
    if (!errors.beginSubmit()) return;
    errors.clearRefusal();
    const variables = {
      orderId: failure.orderId,
      caseId: failure.caseId,
      version: failure.version ?? null,
      body,
    };
    mutation.mutate(
      { ...variables, idempotencyKey: errors.idempotencyKeyFor(variables) },
      {
        onSuccess: () => {
          errors.finishAttempt();
          onClose();
        },
        onError: errors.onError,
      },
    );
  });

  return {
    values,
    choices: decisionsFor(failure, faultGroup),
    feeLock,
    fieldErrors: form.formState.errors,
    canSubmit: form.formState.isValid,
    refusal: errors.refusal,
    submit: () => void submit(),
    set,
    changeFaultGroup: (next: FailureDecisionFormValues["faultGroup"]) => {
      form.setValue("faultGroup", next, touched);
      // Quyết định không còn hợp với nhóm mới → bỏ chọn; phí khoá → về 0
      if (decision && next && !decisionsFor(failure, next).includes(decision)) {
        form.setValue("decision", "", touched);
      }
      if (redeliveryFeeLocked(failure, next) !== null && isRedeliveryDecision(decision)) {
        set("redeliveryFee", "0");
      }
    },
    changeDecision: (next: FailureDecisionFormValues["decision"]) => {
      form.setValue("decision", next, touched);
      if (isRedeliveryDecision(next) && feeLock !== null) set("redeliveryFee", "0");
    },
    changeTerminationBasis: (next: FailureDecisionFormValues["terminationBasis"]) =>
      form.setValue("terminationBasis", next, touched),
    changeFeeBearer: (next: FailureDecisionFormValues["cancellationFeeBearer"]) =>
      form.setValue("cancellationFeeBearer", next, touched),
  };
}
