"use client";

import { useState } from "react";

import { OFFSET_RECEIPT_LABELS as O } from "@/constants/labels-payment-credit";
import { PAYMENT_LIMITS } from "@/constants/payment";
import { ApiError } from "@/lib/api/error";
import { formatMoney } from "@/lib/format";
import { FormDialogBody } from "@/components/shared/FormDialog";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { OptionCombobox } from "@/components/shared/OptionCombobox";
import { Input } from "@/components/ui/input";

import { creditErrorMessage } from "../../credit-errors";
import { useRecordOffsetReceipt } from "../../credit-mutations";
import { installmentTitle } from "../../selectors";

import { offsetComboText as comboText, useOffsetReceiptForm } from "./useOffsetReceiptForm";

import type { ReactNode } from "react";
import type { Installment, PaymentReceipt } from "../../types";

/**
 * Phiếu thu đối trừ (docs 15 §4.2 bước 6c, BR-36; hợp đồng API P8 §E): chọn khoản trừ của khách và đợt của đơn khác, số
 * tiền ≤ còn lại của khoản trừ và ≤ còn phải thu của đợt. Không ô mã sao kê / ngày nhận. UI-only — Backend phải re-check
 * (409 OFFSET_RECEIPT_SELF / OFFSET_RECEIPT_EXCEEDS_CREDIT / CUSTOMER_CREDIT_NOT_OPEN, `payment-receipts:CREATE`).
 */
export function OffsetReceiptForm({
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
  const record = useRecordOffsetReceipt();
  const offset = useOffsetReceiptForm(initial);
  const { form } = offset;
  const { errors } = form.formState;
  const money = (amount: number) => formatMoney(amount, initial.currency);
  const submit = form.handleSubmit((values) =>
    record.mutate(values, {
      onSuccess: (receipt) => {
        onClose();
        onRecorded?.(receipt);
      },
      onError: (failure) => {
        const message = creditErrorMessage(failure);
        if (failure instanceof ApiError && failure.code === "OFFSET_RECEIPT_EXCEEDS_CREDIT") {
          form.setError("amount", { type: "server", message });
          setError(null);
          return;
        }
        setError(message);
      },
    }),
  );
  const noCredits =
    !offset.creditsLoading && !offset.creditsFailed && offset.creditChoices.length === 0;
  return (
    <FormDialogBody
      title={O.kinds.OFFSET}
      description={O.description}
      submitLabel={O.submit}
      canSubmit={!noCredits}
      isPending={record.isPending}
      error={error}
      onCancel={onClose}
      onSubmit={() => void submit()}
    >
      {kindSwitch}
      {noCredits && <p className="text-ink-secondary text-[0.8125rem]">{O.noCredits}</p>}
      <FormField
        id="offset-credit"
        label={O.credit}
        required
        error={errors.customerCreditId?.message}
      >
        <OptionCombobox
          id="offset-credit"
          openOnClick
          text={comboText(O.credit, O.creditPlaceholder, O.noCredits)}
          displayValue={offset.credit?.code ?? ""}
          loading={offset.creditsLoading}
          failed={offset.creditsFailed}
          onRetry={offset.retryCredits}
          hasError={!!errors.customerCreditId}
          options={offset.creditChoices.map((credit) => ({
            value: credit.creditId,
            label: credit.code,
            detail: O.creditOption(credit.sourceOrderNumber, money(credit.remaining)),
            keywords: [credit.sourceOrderNumber],
          }))}
          onSelect={offset.selectCredit}
        />
      </FormField>
      <FormField
        id="offset-installment"
        label={O.installment}
        required
        error={errors.installmentId?.message}
      >
        <OptionCombobox
          id="offset-installment"
          openOnClick
          text={comboText(O.installment, O.installmentPlaceholder, O.noInstallments)}
          displayValue={
            offset.installment
              ? `${offset.installment.orderNumber} · ${installmentTitle(offset.installment)}`
              : ""
          }
          hasError={!!errors.installmentId}
          options={offset.installmentChoices.map((i) => ({
            value: i.installmentId,
            label: `${i.orderNumber} · ${installmentTitle(i)}`,
            detail: O.installmentOption(i.contractNumber, money(i.outstanding)),
            keywords: [i.orderNumber, i.contractNumber],
          }))}
          onSelect={offset.selectInstallment}
        />
      </FormField>
      <FormField
        id="offset-amount"
        label={O.amount}
        required
        error={errors.amount?.message}
        hint={offset.max !== null ? O.amountMax(money(offset.max)) : undefined}
      >
        <Input
          inputMode="numeric"
          className={FORM_INPUT_CLASS}
          {...fieldA11y("offset-amount", errors.amount?.message, true)}
          {...form.register("amount")}
        />
      </FormField>
      <FormField id="offset-note" label={O.note} error={errors.note?.message}>
        <Input
          maxLength={PAYMENT_LIMITS.noteMax}
          className={FORM_INPUT_CLASS}
          {...fieldA11y("offset-note", errors.note?.message)}
          {...form.register("note")}
        />
      </FormField>
    </FormDialogBody>
  );
}
