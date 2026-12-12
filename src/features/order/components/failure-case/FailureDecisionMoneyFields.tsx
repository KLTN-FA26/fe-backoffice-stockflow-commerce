"use client";

import { useId } from "react";

import {
  FAILURE_CASE_LABELS,
  FAILURE_CASE_LIMITS,
  FEE_BEARER_LABELS,
  FEE_BEARERS,
  TERMINATION_BASES,
} from "@/constants";

import { FormField, fieldA11y } from "@/components/shared/FormField";
import { MoneyInput } from "@/components/shared/MoneyInput";

import { isRedeliveryDecision } from "../../failure-case-lifecycle";

import { DecisionSelectField } from "./DecisionSelectField";

import type { FieldErrors } from "react-hook-form";
import type { FailureDecisionFormValues } from "../../failure-case-input-schemas";
import type { DecisionTextField } from "./useFailureDecisionForm";

const D = FAILURE_CASE_LABELS.dialog;

type Values = FailureDecisionFormValues;

function MoneyField({
  label,
  hint,
  value,
  disabled,
  error,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  disabled?: boolean;
  error: string | undefined;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <FormField id={id} label={label} required error={error} hint={hint}>
      <MoneyInput
        {...fieldA11y(id, error, true)}
        value={value}
        disabled={disabled}
        onChange={(next) => onChange(next.slice(0, FAILURE_CASE_LIMITS.feeMaxDigits))}
      />
    </FormField>
  );
}

/**
 * Ô tiền của quyết định: phí giao lại (1 / 2 / 3 — chưa thuế, đến hạn ngay khi ghi; khoá ở 0 khi do bên bán / hợp đồng
 * không có điều khoản — docs 17 §4.15 bước 65) và căn cứ + phí huỷ + bên chịu phí (5 — bước 64, D50).
 */
export function FailureDecisionMoneyFields({
  values,
  errors,
  feeLock,
  overdue,
  set,
  changeTerminationBasis,
  changeFeeBearer,
}: {
  values: Values;
  errors: FieldErrors<Values>;
  /** Lý do khoá phí giao lại ở 0, hoặc null khi nhập được. */
  feeLock: string | null;
  /** Đã quá hạn trả lời → mở căn cứ "thông báo" (bước 66). */
  overdue: boolean;
  set: (name: DecisionTextField, value: string) => void;
  changeTerminationBasis: (value: Values["terminationBasis"]) => void;
  changeFeeBearer: (value: Values["cancellationFeeBearer"]) => void;
}) {
  if (isRedeliveryDecision(values.decision)) {
    return (
      <MoneyField
        label={D.redeliveryFee}
        hint={feeLock ?? D.redeliveryFeeHint}
        value={values.redeliveryFee}
        disabled={feeLock !== null}
        error={errors.redeliveryFee?.message}
        onChange={(next) => set("redeliveryFee", next)}
      />
    );
  }
  if (values.decision !== "TERMINATE") return null;
  const feeAboveZero = Number(values.cancellationFee) > 0;
  return (
    <>
      <DecisionSelectField
        label={D.terminationBasis}
        options={TERMINATION_BASES.map((value) => ({
          value,
          label: FAILURE_CASE_LABELS.terminationBases[value],
          disabled: value === "NOTICE" && !overdue,
        }))}
        value={values.terminationBasis}
        error={errors.terminationBasis?.message}
        hint={overdue ? undefined : D.noticeLocked}
        onChange={(next) =>
          (next === "" || next === "AGREED" || next === "NOTICE") && changeTerminationBasis(next)
        }
      />
      <MoneyField
        label={D.cancellationFee}
        hint={D.cancellationFeeHint}
        value={values.cancellationFee}
        error={errors.cancellationFee?.message}
        onChange={(next) => set("cancellationFee", next)}
      />
      {feeAboveZero && (
        <DecisionSelectField
          label={D.feeBearer}
          options={FEE_BEARERS.map((value) => ({
            value,
            label: FEE_BEARER_LABELS.options[value],
          }))}
          value={values.cancellationFeeBearer}
          error={errors.cancellationFeeBearer?.message}
          onChange={(next) =>
            (next === "" || next === "CUSTOMER" || next === "COMPANY") && changeFeeBearer(next)
          }
        />
      )}
    </>
  );
}
