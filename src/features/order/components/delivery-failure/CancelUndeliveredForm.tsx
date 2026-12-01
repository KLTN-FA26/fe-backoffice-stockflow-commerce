"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import { DELIVERY_FAILURE_LABELS, DELIVERY_FAILURE_LIMITS, REDELIVERY_LABELS } from "@/constants";

import { FormDialogBody } from "@/components/shared/FormDialog";

import {
  CANCEL_CODED_FIELD_ERRORS,
  CANCEL_UNDELIVERED_FIELD_ERRORS,
  DELIVERY_FAILURE_STALE_CODES,
  codedFieldErrors,
  deliveryFailureErrorView,
} from "../../delivery-failure-errors";
import {
  CANCEL_UNDELIVERED_DEFAULTS,
  cancelUndeliveredSchema,
} from "../../delivery-failure-input-schemas";
import { OrderRefusalAlert } from "../OrderRefusalAlert";
import { NoteField } from "../ReasonDialogFields";
import { useOrderActionErrors } from "../useOrderActionErrors";

import { AgreedFeeInputs } from "./AgreedFeeInputs";
import { TerminationFields } from "./TerminationFields";

import type { useCancelUndelivered } from "../../delivery-failure-mutations";
import type {
  CancelUndeliveredFormValues,
  CancelUndeliveredValues,
  TerminationContext,
} from "../../delivery-failure-input-schemas";
import type { OtherOpenCase } from "./TerminationFields";

export interface CancelTarget {
  orderId: string;
  orderNumber: string;
  /** Vắng = chấm dứt khi lô hoàn chưa có ca (`POST /orders/{id}/delivery-failures/cancellation`). */
  caseId?: string;
  context: TerminationContext;
  /** `noticeAllowed` của ca đang mở (luôn false khi chưa có ca). */
  noticeAllowed: boolean;
  /** Ngày cuối khách trả lời của ca — cho câu giải thích khi `NOTICE` bị khoá. */
  lastDay: string | null;
  otherCases: readonly OtherOpenCase[];
}

const L = DELIVERY_FAILURE_LABELS.cancel;
const T = REDELIVERY_LABELS.termination;

/**
 * Form chấm dứt (§2.C'): các ô theo ngữ cảnh ca (`TerminationFields`), ghi chú, phí huỷ đã thoả thuận (không cho bản ghi
 * lạc). Lỗi `basis` code `NoticeTooEarly` có câu riêng. UI-only — Backend phải re-check.
 */
export function CancelForm({
  target,
  mutation,
  onClose,
}: {
  target: CancelTarget;
  mutation: ReturnType<typeof useCancelUndelivered>;
  onClose: () => void;
}) {
  const stray = target.context.strayRecord;
  const form = useForm<CancelUndeliveredFormValues, unknown, CancelUndeliveredValues>({
    resolver: zodResolver(cancelUndeliveredSchema(target.context)),
    mode: "onTouched",
    defaultValues: CANCEL_UNDELIVERED_DEFAULTS,
  });
  const [withFee, note] = useWatch({ control: form.control, name: ["withFee", "note"] });
  const errors = useOrderActionErrors(
    (error) => deliveryFailureErrorView(error, "cancel"),
    DELIVERY_FAILURE_STALE_CODES,
    onClose,
    {
      map: CANCEL_UNDELIVERED_FIELD_ERRORS,
      setError: (field, message) => form.setError(field, { type: "server", message }),
    },
  );

  const submit = form.handleSubmit((values) => {
    if (!errors.beginSubmit()) return;
    errors.clearRefusal();
    const variables = { orderId: target.orderId, caseId: target.caseId, ...values };
    mutation.mutate(
      { ...variables, idempotencyKey: errors.idempotencyKeyFor(variables) },
      {
        onSuccess: () => {
          errors.finishAttempt();
          onClose();
        },
        onError: (error) => {
          errors.onError(error);
          for (const coded of codedFieldErrors(error, CANCEL_CODED_FIELD_ERRORS)) {
            form.setError(coded.field, { type: "server", message: coded.message });
          }
        },
      },
    );
  });

  const description = stray
    ? T.recordDescription
    : target.caseId
      ? L.description(target.orderNumber)
      : L.descriptionWithoutCase(target.orderNumber);
  return (
    <FormDialogBody
      title={stray ? T.recordTitle(target.orderNumber) : `${L.title} · ${target.orderNumber}`}
      description={description}
      submitLabel={stray ? T.recordSubmit : L.submit}
      danger
      canSubmit={form.formState.isValid}
      isPending={mutation.isPending}
      error={null}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      <TerminationFields
        form={form}
        context={target.context}
        noticeAllowed={target.noticeAllowed}
        lastDay={target.lastDay}
        otherCases={target.otherCases}
      />
      <NoteField
        label={L.note}
        placeholder={L.notePlaceholder}
        value={note}
        max={DELIVERY_FAILURE_LIMITS.noteMax}
        required
        autoFocus={!target.context.needsCause}
        hint={null}
        error={form.formState.errors.note?.message}
        onChange={(next) =>
          form.setValue("note", next, { shouldValidate: true, shouldTouch: true })
        }
      />
      {!stray && <AgreedFeeInputs form={form} enabled={withFee} />}
      {errors.refusal && <OrderRefusalAlert view={errors.refusal} />}
    </FormDialogBody>
  );
}
