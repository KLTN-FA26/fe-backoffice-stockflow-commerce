"use client";

import { useState } from "react";
import { Controller } from "react-hook-form";

import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { PAYMENT_LIMITS } from "@/constants/payment";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { DatePicker } from "@/components/shared/DatePicker";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Input } from "@/components/ui/input";

import { receiptErrorMessage, receiptFieldError } from "../errors";
import { useRecordReceipt } from "../mutations";
import { todayInVietnam } from "../input-schemas";
import { useReceiptForm } from "../useReceiptForm";

import { OffsetReceiptForm } from "./credits/OffsetReceiptForm";
import { useReceiptKind } from "./credits/useReceiptKind";
import { pasteTrimmed } from "./paste-trim";
import { ReceiptLinesEditor } from "./ReceiptLinesEditor";

import type { ReactNode } from "react";
import type { Installment, PaymentReceipt } from "../types";

const L = PAYMENT_LABELS.recordDialog;

function RecordReceiptForm({
  initial,
  kindSwitch,
  onClose,
  onRecorded,
}: {
  initial: Installment;
  kindSwitch: ReactNode;
  onClose: () => void;
  onRecorded?: (receipt: PaymentReceipt) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const record = useRecordReceipt();
  const { form, lines, choices, loadFailed } = useReceiptForm(initial);
  const { errors } = form.formState;
  const submit = form.handleSubmit((values) =>
    record.mutate(values, {
      onSuccess: (receipt) => {
        onClose();
        onRecorded?.(receipt);
      },
      onError: (failure) => {
        const fieldError = receiptFieldError(failure, (installmentId) =>
          values.lines.findIndex((line) => line.installmentId === installmentId),
        );
        if (fieldError) {
          // Gắn vào ô: RHF tự xoá khi ô được sửa — không còn câu lỗi cũ treo trên form.
          form.setError(fieldError.field, { type: "server", message: fieldError.message });
          if (fieldError.field === "reference") {
            setError(null);
            return;
          }
        }
        setError(receiptErrorMessage(failure));
      },
    }),
  );

  return (
    <FormDialogBody
      title={
        initial.customerName
          ? L.titleFor(initial.customerName, initial.customerCode ?? null)
          : L.title
      }
      description={L.description}
      submitLabel={L.submit}
      canSubmit
      isPending={record.isPending}
      error={error ?? (loadFailed ? L.loadFailed : null)}
      onCancel={onClose}
      onSubmit={() => void submit()}
    >
      {kindSwitch}
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          id="receipt-reference"
          label={L.reference}
          required
          error={errors.reference?.message}
          hint={L.referenceHint}
        >
          <Input
            autoFocus
            maxLength={PAYMENT_LIMITS.referenceMax}
            className={FORM_INPUT_CLASS}
            placeholder={L.referencePlaceholder}
            autoComplete="off"
            {...fieldA11y("receipt-reference", errors.reference?.message, true)}
            {...form.register("reference")}
            onPaste={(event) =>
              pasteTrimmed(event, (value) =>
                form.setValue("reference", value, { shouldDirty: true, shouldValidate: true }),
              )
            }
          />
        </FormField>
        <FormField
          id="receipt-received-on"
          label={L.receivedOn}
          required
          error={errors.receivedOn?.message}
        >
          <Controller
            control={form.control}
            name="receivedOn"
            render={({ field }) => (
              <DatePicker
                id="receipt-received-on"
                value={field.value}
                onChange={field.onChange}
                max={todayInVietnam()}
                aria-invalid={errors.receivedOn ? true : undefined}
              />
            )}
          />
        </FormField>
      </div>
      <ReceiptLinesEditor
        control={form.control}
        setValue={form.setValue}
        errors={errors}
        choices={choices}
        watched={lines}
        currency={initial.currency}
        fixedInstallmentId={initial.installmentId}
      />
      {errors.lines?.message && (
        <p role="alert" className="text-danger text-xs">
          {errors.lines.message}
        </p>
      )}
      <FormField id="receipt-note" label={L.note} error={errors.note?.message}>
        <Input
          maxLength={PAYMENT_LIMITS.noteMax}
          className={FORM_INPUT_CLASS}
          {...fieldA11y("receipt-note", errors.note?.message)}
          {...form.register("note")}
        />
      </FormField>
    </FormDialogBody>
  );
}

/** P8: phiếu tiền ngân hàng hoặc phiếu đối trừ khoản trừ (`useReceiptKind`). */
function ReceiptKindForms({
  initial,
  onClose,
  onRecorded,
}: {
  initial: Installment;
  onClose: () => void;
  onRecorded?: (receipt: PaymentReceipt) => void;
}) {
  const { offset, kindSwitch } = useReceiptKind();
  const Form = offset ? OffsetReceiptForm : RecordReceiptForm;
  return (
    <Form initial={initial} kindSwitch={kindSwitch} onClose={onClose} onRecorded={onRecorded} />
  );
}

/**
 * Lập phiếu thu từ một đợt (docs 15 §4.2 bước 6): khách lấy từ đợt, thêm được các đợt khác còn nhận
 * tiền của CÙNG khách. Phiếu `Recorded` không sửa được (BR-04) — ghi sai thì huỷ phiếu và lập lại.
 */
export function RecordReceiptDialog({
  installment,
  onClose,
  onRecorded,
}: {
  installment: Installment | null;
  onClose: () => void;
  onRecorded?: (receipt: PaymentReceipt) => void;
}) {
  return (
    <FormDialog
      open={installment !== null}
      onOpenChange={(open) => !open && onClose()}
      className="sm:max-w-[640px]"
    >
      {installment && (
        <ReceiptKindForms
          key={installment.installmentId}
          initial={installment}
          onClose={onClose}
          onRecorded={onRecorded}
        />
      )}
    </FormDialog>
  );
}
