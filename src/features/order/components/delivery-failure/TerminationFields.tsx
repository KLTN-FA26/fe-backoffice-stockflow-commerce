"use client";

import { useId } from "react";
import { useWatch } from "react-hook-form";

import {
  ORDER_DELIVERY_FAILURE_LABELS,
  ORDER_DELIVERY_FAILURE_REASONS,
  REDELIVERY_LABELS,
  TERMINATION_BASES,
} from "@/constants";

import { Notice } from "@/components/shared/Notice";
import { SegmentedControl } from "@/components/shared/SegmentedControl";

import { FormFieldError } from "../FormFieldError";
import { ReasonSelectField } from "../ReasonDialogFields";

import type { UseFormReturn } from "react-hook-form";
import type {
  CancelUndeliveredFormValues,
  CancelUndeliveredValues,
  TerminationBasis,
  TerminationContext,
} from "../../delivery-failure-input-schemas";

const T = REDELIVERY_LABELS.termination;
const CAUSE_OPTIONS = ORDER_DELIVERY_FAILURE_REASONS.map((value) => ({
  value,
  label: ORDER_DELIVERY_FAILURE_LABELS[value],
}));

export interface OtherOpenCase {
  caseId: string;
  label: string;
}

/**
 * Các ô riêng của chấm dứt (§2.C'): nguyên nhân thực tế của ca (khi ca `OPEN`), căn cứ chấm dứt (`NOTICE` chỉ bật theo
 * `noticeAllowed` của ca — BE tính đúng luật server), nguyên nhân cho MỖI ca `OPEN` khác của đơn, và phạm vi lệnh. Bản ghi
 * lạc: chỉ nguyên nhân. UI-only — Backend phải re-check (400 `basis` NoticeTooEarly, `otherCauses`).
 */
export function TerminationFields({
  form,
  context,
  noticeAllowed,
  lastDay,
  otherCases,
}: {
  form: UseFormReturn<CancelUndeliveredFormValues, unknown, CancelUndeliveredValues>;
  context: TerminationContext;
  noticeAllowed: boolean;
  lastDay: string | null;
  otherCases: readonly OtherOpenCase[];
}) {
  const basisLabelId = useId();
  const [cause, basis, otherCauses] = useWatch({
    control: form.control,
    name: ["cause", "basis", "otherCauses"],
  });
  const errors = form.formState.errors;
  const set = (name: "cause" | "basis", value: string) =>
    form.setValue(name, value, { shouldValidate: true, shouldTouch: true });
  const setOther = (caseId: string, value: string) =>
    form.setValue(
      "otherCauses",
      { ...otherCauses, [caseId]: value },
      { shouldValidate: true, shouldTouch: true },
    );
  // Lỗi của từng ca (form) hoặc của cả nhóm (BE 400 field `otherCauses`)
  const otherError = (caseId: string): string | undefined => {
    const group = errors.otherCauses;
    const own = group?.[caseId]?.message;
    if (typeof own === "string") return own;
    return typeof group?.message === "string" ? group.message : undefined;
  };

  return (
    <>
      {context.needsCause && (
        <ReasonSelectField
          label={T.cause}
          options={CAUSE_OPTIONS}
          value={cause}
          error={errors.cause?.message}
          onChange={(next) => set("cause", next)}
        />
      )}
      {!context.strayRecord && (
        <div className="grid gap-1.5">
          <p id={basisLabelId} className="text-ink-secondary text-xs font-medium">
            {T.basis} <span className="text-danger">*</span>
          </p>
          <SegmentedControl<TerminationBasis>
            value={basis === "AGREED" || basis === "NOTICE" ? basis : undefined}
            onChange={(next) => set("basis", next)}
            labelledBy={basisLabelId}
            options={TERMINATION_BASES.map((value) => ({
              value,
              label: T.bases[value],
              disabled: value === "NOTICE" && !noticeAllowed,
            }))}
          />
          {!noticeAllowed && <p className="text-ink-tertiary text-xs">{T.noticeLocked(lastDay)}</p>}
          {basis === "NOTICE" && <p className="text-ink-secondary text-xs">{T.noticeNoteHint}</p>}
          <FormFieldError id={`${basisLabelId}-error`} message={errors.basis?.message} />
        </div>
      )}
      {otherCases.length > 0 && (
        <fieldset className="border-border-default space-y-2 rounded-[var(--r-sm)] border p-3">
          <legend className="text-ink-secondary px-1 text-xs font-medium">{T.otherCauses}</legend>
          <p className="text-ink-tertiary text-xs">{T.otherCausesHint}</p>
          {otherCases.map((other) => (
            <ReasonSelectField
              key={other.caseId}
              label={other.label}
              options={CAUSE_OPTIONS}
              value={otherCauses[other.caseId] ?? ""}
              error={otherError(other.caseId)}
              onChange={(next) => setOther(other.caseId, next)}
            />
          ))}
        </fieldset>
      )}
      {!context.strayRecord && (
        <Notice tone="warning">
          <span className="block">{T.scope}</span>
          <span className="block">{T.feeSettlement}</span>
        </Notice>
      )}
    </>
  );
}
