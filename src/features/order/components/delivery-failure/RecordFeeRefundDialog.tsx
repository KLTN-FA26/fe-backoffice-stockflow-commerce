"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { Controller, useForm } from "react-hook-form";

import { DELIVERY_FAILURE_LIMITS, REDELIVERY_REFUND_LABELS } from "@/constants";
import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { formatMoney, toLocalIsoDate, todayIso } from "@/lib/format";
import { ConfirmFacts } from "@/components/shared/ConfirmDetails";
import { DatePicker } from "@/components/shared/DatePicker";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Input } from "@/components/ui/input";

import {
  FEE_REFUND_FIELD_ERRORS,
  deliveryFailureErrorView,
  isStaleFeeRefund,
} from "../../delivery-failure-errors";
import { buildFeeRefundSchema } from "../../delivery-failure-input-schemas";
import { useRecordFeeRefund } from "../../delivery-failure-mutations";
import { OrderRefusalAlert } from "../OrderRefusalAlert";
import { useOrderActionErrors } from "../useOrderActionErrors";

import type { ReactNode } from "react";
import type { FeeRefundFormValues, FeeRefundValues } from "../../delivery-failure-input-schemas";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";

const L = REDELIVERY_REFUND_LABELS.dialog;
const F = PAYMENT_LABELS.recordRefundDialog;

interface RecordFeeRefundProps {
  owed: DeliveryFailureCase;
  /** The account the money goes to; undefined when the viewer may not read it. */
  bankAccount: ReactNode;
  onClose: () => void;
}

/**
 * "Ghi đã hoàn" of a redelivery fee (BE `POST …/redelivery-fee-refunds`): the transfer itself is made at the bank, this
 * records its day and its reference. The amount is the whole figure owed, so it is shown and not typed. UI-only: the BE
 * checks `payment-refunds:CREATE`, the amount and the day again.
 */
export function RecordFeeRefundDialog(props: RecordFeeRefundProps) {
  const mutation = useRecordFeeRefund();
  return (
    <FormDialog open onOpenChange={(open) => !open && !mutation.isPending && props.onClose()}>
      <RecordFeeRefundForm {...props} mutation={mutation} />
    </FormDialog>
  );
}

function RecordFeeRefundForm({
  owed,
  bankAccount,
  onClose,
  mutation,
}: RecordFeeRefundProps & { mutation: ReturnType<typeof useRecordFeeRefund> }) {
  const tripDay = owed.redeliveredAt ? toLocalIsoDate(owed.redeliveredAt) : null;
  const schema = useMemo(() => buildFeeRefundSchema(tripDay), [tripDay]);
  const form = useForm<FeeRefundFormValues, unknown, FeeRefundValues>({
    resolver: zodResolver(schema),
    defaultValues: { refundedOn: todayIso(), reference: "", note: "" },
  });
  const failures = useOrderActionErrors(
    (error) => deliveryFailureErrorView(error, "fee-refund"),
    isStaleFeeRefund,
    onClose,
    {
      map: FEE_REFUND_FIELD_ERRORS,
      setError: (field, message) => form.setError(field, { type: "server", message }),
    },
  );
  const { errors } = form.formState;

  const submit = form.handleSubmit((values) => {
    if (!failures.beginSubmit()) return;
    failures.clearRefusal();
    const refund = {
      orderId: owed.orderId,
      caseId: owed.caseId,
      amount: owed.redeliveryFeeRefundOwed,
      ...values,
    };
    mutation.mutate(
      { ...refund, idempotencyKey: failures.idempotencyKeyFor(refund) },
      {
        onSuccess: () => {
          failures.finishAttempt();
          onClose();
        },
        onError: failures.onError,
      },
    );
  });

  return (
    <FormDialogBody
      title={F.title(owed.orderNumber)}
      description={L.description}
      submitLabel={F.submit}
      canSubmit
      isPending={mutation.isPending}
      error={null}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      <ConfirmFacts
        facts={[
          [F.customer, owed.customerName ?? owed.customerCode],
          [F.bankAccount, bankAccount],
          [
            L.amount,
            <span key="amount" className="font-semibold">
              {formatMoney(owed.redeliveryFeeRefundOwed)}
            </span>,
          ],
        ]}
      />
      <div className="grid gap-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
        <FormField
          id="fee-refund-day"
          label={F.refundedOn}
          required
          error={errors.refundedOn?.message}
        >
          <Controller
            control={form.control}
            name="refundedOn"
            render={({ field }) => (
              <DatePicker
                {...fieldA11y("fee-refund-day", errors.refundedOn?.message)}
                value={field.value}
                onChange={field.onChange}
                min={tripDay ?? undefined}
                max={todayIso()}
              />
            )}
          />
        </FormField>
        <FormField
          id="fee-refund-reference"
          label={F.reference}
          required
          error={errors.reference?.message}
        >
          <Input
            autoFocus
            autoComplete="off"
            maxLength={DELIVERY_FAILURE_LIMITS.refundReferenceMax}
            className={FORM_INPUT_CLASS}
            placeholder={F.referencePlaceholder}
            {...fieldA11y("fee-refund-reference", errors.reference?.message)}
            {...form.register("reference")}
          />
        </FormField>
      </div>
      <FormField id="fee-refund-note" label={F.note} error={errors.note?.message}>
        <Input
          maxLength={DELIVERY_FAILURE_LIMITS.noteMax}
          className={FORM_INPUT_CLASS}
          {...fieldA11y("fee-refund-note", errors.note?.message)}
          {...form.register("note")}
        />
      </FormField>
      {failures.refusal && <OrderRefusalAlert view={failures.refusal} />}
    </FormDialogBody>
  );
}
