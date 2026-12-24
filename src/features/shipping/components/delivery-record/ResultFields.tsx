"use client";

import { useFormContext } from "react-hook-form";

import {
  DELIVERY_FAILURE_REASON_LABELS,
  DELIVERY_RECORD_DIALOG_LABELS as D,
  DELIVERY_RECORD_FAILURE_REASONS,
  DELIVERY_RECORD_LIMITS as LIM,
  DELIVERY_RESULT_LABELS,
} from "@/constants";
import {
  FIELD_LABEL_CLASS,
  fieldA11y,
  FORM_INPUT_CLASS,
  FormField,
} from "@/components/shared/FormField";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Textarea } from "@/components/ui/textarea";

import { FieldError } from "../primitives";
import { UploadIdsField } from "./UploadIdsField";

import type { DeliveryFormFields, DeliveryFormState } from "./delivery-form-state";

const TEXTAREA = FORM_INPUT_CLASS.replace("h-9", "min-h-16");

/**
 * Kết quả (các dạng được chọn) + phần của từng dạng: POD + bảo lưu (đã giao, có ngoại lệ) / lý do + ghi chú + ảnh (giao thất bại).
 * Dùng chung cho nhập thay (P5) và sửa kết quả (P6); `podHint` / `evidenceHint` thay câu gợi ý của hai ô file.
 */
export function ResultFields({
  state,
  shipmentId,
  podHint = D.podHint,
  evidenceHint = D.evidenceHint,
}: {
  state: DeliveryFormState;
  shipmentId: string;
  podHint?: string;
  evidenceHint?: string;
}) {
  const form = useFormContext<DeliveryFormFields>();
  const { result } = state;
  const errors = form.formState.errors;
  return (
    <>
      <div>
        <p className={`${FIELD_LABEL_CLASS} mb-1`}>
          {D.result} <span className="text-danger">*</span>
        </p>
        <SegmentedControl
          id="delivery-result"
          label={D.result}
          value={result}
          onChange={state.pickResult}
          options={state.results.map((value) => ({
            value,
            label: DELIVERY_RESULT_LABELS[value],
          }))}
        />
      </div>
      {result && result !== "FAILED" && (
        <>
          <UploadIdsField
            key="pod"
            shipmentId={shipmentId}
            kind="POD"
            label={D.pod}
            hint={podHint}
            required
            error={errors.podUploadIds?.message}
            onChange={state.onUploads("pod", "podUploadIds")}
          />
          <FormField
            id="record-reservation"
            label={D.reservation}
            error={errors.reservation?.message}
          >
            <Textarea
              {...fieldA11y("record-reservation", errors.reservation?.message)}
              {...form.register("reservation")}
              rows={2}
              maxLength={LIM.reservationMax}
              placeholder={D.reservationPlaceholder}
              className={TEXTAREA}
            />
          </FormField>
        </>
      )}
      {result === "FAILED" && (
        <>
          <div>
            <p className={`${FIELD_LABEL_CLASS} mb-1`}>
              {D.failureReason} <span className="text-danger">*</span>
            </p>
            <SegmentedControl
              id="delivery-failure-reason"
              label={D.failureReason}
              value={state.failureReason}
              onChange={state.pickReason}
              options={DELIVERY_RECORD_FAILURE_REASONS.map((value) => ({
                value,
                label: DELIVERY_FAILURE_REASON_LABELS[value] ?? value,
              }))}
            />
            <FieldError>{errors.failureReason?.message}</FieldError>
          </div>
          <FormField
            id="record-failure-note"
            label={D.failureNote}
            required={state.failureReason === "OTHER"}
            hint={D.failureNoteHint}
            error={errors.failureNote?.message}
          >
            <Textarea
              {...fieldA11y("record-failure-note", errors.failureNote?.message, true)}
              {...form.register("failureNote")}
              rows={2}
              maxLength={LIM.failureNoteMax}
              className={TEXTAREA}
            />
          </FormField>
          <UploadIdsField
            key="evidence"
            shipmentId={shipmentId}
            kind="FAILURE_EVIDENCE"
            label={D.evidence}
            hint={evidenceHint}
            required
            error={errors.evidenceUploadIds?.message}
            onChange={state.onUploads("evidence", "evidenceUploadIds")}
          />
        </>
      )}
    </>
  );
}
