"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { PAYABLE_LABELS } from "@/constants/labels-payment-credit";
import { PAYABLE_CHOICES, PAYMENT_LIMITS } from "@/constants/payment";
import { formatMoney } from "@/lib/format";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Textarea } from "@/components/ui/textarea";

import { payableChoiceInputSchema } from "../../credit-input-schemas";
import { creditErrorMessage } from "../../credit-errors";
import { payableChoiceDisabled } from "../../credit-lifecycle";
import { useChoosePayable } from "../../credit-mutations";

import type { PayableChoice } from "@/constants/payment";
import type { CustomerPayable, PayableChoiceFormValues, PayableChoiceInput } from "../../types";

const D = PAYABLE_LABELS.dialog;

function ChoiceForm({
  payable,
  currency,
  onClose,
}: {
  payable: CustomerPayable;
  currency: string;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const choose = useChoosePayable();
  const form = useForm<PayableChoiceFormValues, unknown, PayableChoiceInput>({
    resolver: zodResolver(payableChoiceInputSchema),
    defaultValues: { choice: payable.choice === "REFUND" ? "CREDIT" : "REFUND", note: "" },
  });
  const choice = useWatch({ control: form.control, name: "choice" });
  const noteError = form.formState.errors.note?.message;
  const submit = form.handleSubmit((values) => {
    setError(null);
    choose.mutate(
      {
        orderId: payable.orderId,
        payableId: payable.payableId,
        version: payable.version,
        ...values,
      },
      { onSuccess: onClose, onError: (failure) => setError(creditErrorMessage(failure)) },
    );
  });
  const hint = (value: PayableChoice) =>
    value === "CREDIT" && !payable.canChooseCredit
      ? D.creditUnavailable
      : value === "REFUND" && payable.choice === "REFUND"
        ? D.refundCurrent
        : value === "CREDIT"
          ? D.CREDITHint
          : D.REFUNDHint;
  return (
    <FormDialogBody
      title={D.title}
      description={D.description(formatMoney(payable.amount, currency))}
      submitLabel={D.submit}
      canSubmit={!payableChoiceDisabled(payable, choice)}
      isPending={choose.isPending}
      error={error}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      <FormField id="payable-choice" label={D.choice} required>
        <SegmentedControl
          id="payable-choice"
          label={D.choice}
          value={choice}
          onChange={(next) => form.setValue("choice", next, { shouldValidate: true })}
          options={PAYABLE_CHOICES.map((value) => ({
            value,
            label: D[value],
            disabled: payableChoiceDisabled(payable, value),
          }))}
        />
      </FormField>
      <p className="text-ink-secondary text-xs">{hint(choice)}</p>
      <FormField id="payable-note" label={D.note} error={noteError}>
        <Textarea
          rows={2}
          maxLength={PAYMENT_LIMITS.choiceNoteMax}
          placeholder={D.notePlaceholder}
          className={FORM_TEXTAREA_CLASS}
          {...fieldA11y("payable-note", noteError)}
          {...form.register("note")}
        />
      </FormField>
    </FormDialogBody>
  );
}

/**
 * "Ghi lựa chọn của khách" (TT-11, TT-19; hợp đồng API P8 §C2): Sale ghi khách nhận hoàn hay giữ làm khoản trừ cho MỘT số
 * phải trả. `CREDIT` là cuối — đổi lại bằng "khách đổi ý" trên khoản trừ. UI-only — Backend phải re-check
 * (`sales-order-holds:UPDATE`, 409 CUSTOMER_PAYABLE_CHOICE_NOT_ALLOWED / OPTIMISTIC_LOCK).
 */
export function PayableChoiceDialog({
  payable,
  currency,
  onClose,
}: {
  payable: CustomerPayable | null;
  currency: string;
  onClose: () => void;
}) {
  return (
    <FormDialog open={payable !== null} onOpenChange={(open) => !open && onClose()}>
      {payable && (
        <ChoiceForm
          key={payable.payableId}
          payable={payable}
          currency={currency}
          onClose={onClose}
        />
      )}
    </FormDialog>
  );
}
