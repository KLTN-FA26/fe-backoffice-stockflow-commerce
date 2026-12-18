"use client";

import {
  FAILURE_CASE_LABELS,
  FAILURE_CASE_LIMITS,
  FAILURE_DECISIONS,
  FAILURE_FAULT_GROUPS,
} from "@/constants";
import { formatDate } from "@/lib/format/date";

import { FormDialogBody } from "@/components/shared/FormDialog";
import { Notice } from "@/components/shared/Notice";

import { OrderRefusalAlert } from "../OrderRefusalAlert";
import { NoteField } from "../ReasonDialogFields";

import { DecisionSelectField } from "./DecisionSelectField";
import { FailureDecisionMoneyFields } from "./FailureDecisionMoneyFields";
import { failureCaseTitle } from "./FailureCaseHeader";
import { useFailureDecisionForm } from "./useFailureDecisionForm";

import type { useDecideFailureCase } from "../../delivery-failure-mutations";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";
import type { FailureDecisionFormValues } from "../../failure-case-input-schemas";

const D = FAILURE_CASE_LABELS.dialog;
const FAULT_OPTIONS = FAILURE_FAULT_GROUPS.map((value) => ({
  value,
  label: FAILURE_CASE_LABELS.faultGroups[value],
}));

const isFault = (value: string): value is FailureDecisionFormValues["faultGroup"] =>
  value === "" || (FAILURE_FAULT_GROUPS as readonly string[]).includes(value);
const isDecision = (value: string): value is FailureDecisionFormValues["decision"] =>
  value === "" || (FAILURE_DECISIONS as readonly string[]).includes(value);

/**
 * Hộp thoại "Ghi quyết định" (docs 17 §4.15 bước 64): nhóm lỗi → quyết định (lọc theo nhóm lỗi + `allowedDecisions`) → ô
 * riêng của quyết định (đợt giao kèm, phụ lục đổi địa chỉ, căn cứ chấm dứt, phí) → ghi chú căn cứ. UI-only — BE re-check.
 */
export function FailureDecisionForm({
  failure,
  mutation,
  onClose,
}: {
  failure: DeliveryFailureCase;
  mutation: ReturnType<typeof useDecideFailureCase>;
  onClose: () => void;
}) {
  const form = useFailureDecisionForm(failure, mutation, onClose);
  const { values, fieldErrors: errors } = form;
  const decision = values.decision;
  return (
    <FormDialogBody
      title={D.title(failureCaseTitle(failure))}
      description={D.description}
      submitLabel={D.submit}
      canSubmit={form.canSubmit}
      isPending={mutation.isPending}
      error={null}
      onSubmit={form.submit}
      onCancel={onClose}
    >
      <DecisionSelectField
        label={D.faultGroup}
        options={FAULT_OPTIONS}
        value={values.faultGroup}
        error={errors.faultGroup?.message}
        hint={
          values.faultGroup ? FAILURE_CASE_LABELS.faultGroupHints[values.faultGroup] : undefined
        }
        onChange={(next) => isFault(next) && form.changeFaultGroup(next)}
      />
      {!failure.goodsBack && <Notice tone="info">{D.goodsNotBack}</Notice>}
      {values.faultGroup && form.choices.length === 0 ? (
        <Notice tone="warning">{D.noDecision}</Notice>
      ) : (
        <DecisionSelectField
          label={D.decision}
          placeholder={D.decisionPlaceholder}
          options={form.choices.map((value) => ({
            value,
            label: FAILURE_CASE_LABELS.decisions[value],
          }))}
          value={decision}
          error={errors.decision?.message}
          hint={decision ? FAILURE_CASE_LABELS.decisionHints[decision] : undefined}
          onChange={(next) => isDecision(next) && form.changeDecision(next)}
        />
      )}
      {decision === "REDELIVER_WITH_NEXT_BATCH" && (
        <DecisionSelectField
          label={D.nextBatch}
          placeholder={D.nextBatchPlaceholder}
          options={failure.nextBatches.map((batch) => ({
            value: batch.deliveryBatchId,
            label: D.nextBatchOption(batch.seq),
          }))}
          value={values.travelsWithBatchId}
          error={errors.travelsWithBatchId?.message}
          onChange={(next) => form.set("travelsWithBatchId", next)}
        />
      )}
      {decision === "REDELIVER_NEW_ADDRESS" &&
        (failure.addressAmendments.length === 0 ? (
          <Notice tone="warning">{D.noAmendment}</Notice>
        ) : (
          <DecisionSelectField
            label={D.amendment}
            placeholder={D.amendmentPlaceholder}
            options={failure.addressAmendments.map((entry) => ({
              value: entry.amendmentId,
              label: [entry.address, entry.effectiveAt ? formatDate(entry.effectiveAt) : null]
                .filter(Boolean)
                .join(" · "),
            }))}
            value={values.addressAmendmentId}
            error={errors.addressAmendmentId?.message}
            onChange={(next) => form.set("addressAmendmentId", next)}
          />
        ))}
      <FailureDecisionMoneyFields
        values={values}
        errors={errors}
        feeExpected={form.feeExpected}
        overdue={failure.overdue}
        set={form.set}
        changeTerminationBasis={form.changeTerminationBasis}
        changeFeeBearer={form.changeFeeBearer}
      />
      <NoteField
        label={D.basisNote}
        placeholder={D.basisPlaceholder}
        value={values.basisNote}
        max={FAILURE_CASE_LIMITS.basisNoteMax}
        required
        autoFocus={false}
        hint={null}
        error={errors.basisNote?.message}
        onChange={(next) => form.set("basisNote", next)}
      />
      {form.refusal && <OrderRefusalAlert view={form.refusal} />}
    </FormDialogBody>
  );
}
