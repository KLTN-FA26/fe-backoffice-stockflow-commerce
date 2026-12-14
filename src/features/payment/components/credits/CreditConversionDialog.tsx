"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { CUSTOMER_CREDIT_LABELS } from "@/constants/labels-payment-credit";
import { PAYMENT_LIMITS } from "@/constants/payment";
import { formatMoney } from "@/lib/format";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Textarea } from "@/components/ui/textarea";

import { creditRefundConversionInputSchema } from "../../credit-input-schemas";
import { creditErrorMessage } from "../../credit-errors";
import { creditConvertible } from "../../credit-lifecycle";
import { useConvertCreditToRefund } from "../../credit-mutations";
import { useCustomerCredit } from "../../credit-queries";

import type { CreditRefundConversionInput, CustomerCredit } from "../../types";

const C = CUSTOMER_CREDIT_LABELS.conversion;

function ConversionForm({ credit, onClose }: { credit: CustomerCredit; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const convert = useConvertCreditToRefund();
  const form = useForm<CreditRefundConversionInput>({
    resolver: zodResolver(creditRefundConversionInputSchema),
    mode: "onTouched",
    defaultValues: { reason: "" },
  });
  const reasonError = form.formState.errors.reason?.message;
  const submit = form.handleSubmit((values) => {
    setError(null);
    convert.mutate(
      { creditId: credit.creditId, version: credit.version, ...values },
      { onSuccess: onClose, onError: (failure) => setError(creditErrorMessage(failure)) },
    );
  });
  return (
    <FormDialogBody
      title={`${C.title} · ${credit.code}`}
      description={C.description(
        formatMoney(credit.remaining, credit.currency),
        credit.sourceOrderNumber,
      )}
      submitLabel={C.submit}
      canSubmit={creditConvertible(credit)}
      isPending={convert.isPending}
      error={error}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      <FormField id="credit-conversion-reason" label={C.reason} required error={reasonError}>
        <Textarea
          autoFocus
          rows={3}
          maxLength={PAYMENT_LIMITS.conversionReasonMax}
          placeholder={C.reasonPlaceholder}
          className={FORM_TEXTAREA_CLASS}
          {...fieldA11y("credit-conversion-reason", reasonError, true)}
          {...form.register("reason")}
        />
      </FormField>
    </FormDialogBody>
  );
}

/** Chờ chi tiết khoản trừ (cần `version` mới nhất — danh sách trên đơn không mang `version`). */
function ConversionLoader({ creditId, onClose }: { creditId: string; onClose: () => void }) {
  const credit = useCustomerCredit(creditId);
  if (credit.data) return <ConversionForm credit={credit.data} onClose={onClose} />;
  return (
    <FormDialogBody
      title={C.title}
      submitLabel={C.submit}
      canSubmit={false}
      isPending={false}
      error={credit.isError ? creditErrorMessage(credit.error) : null}
      onSubmit={() => undefined}
      onCancel={onClose}
    >
      {!credit.isError && <p className="text-ink-secondary text-[0.8125rem]">{C.loading}</p>}
    </FormDialogBody>
  );
}

/**
 * "Khách đổi ý — chuyển thành hoàn" (docs 15 §4.5 bước 16b, TT-11; hợp đồng API P8 §D2): toàn bộ phần còn lại của khoản trừ
 * thành tiền còn phải hoàn của đơn nguồn. UI-only — Backend phải re-check (`sales-order-holds:UPDATE`, 409
 * CUSTOMER_CREDIT_NOT_OPEN / OPTIMISTIC_LOCK).
 */
export function CreditConversionDialog({
  creditId,
  onClose,
}: {
  creditId: string | null;
  onClose: () => void;
}) {
  return (
    <FormDialog open={creditId !== null} onOpenChange={(open) => !open && onClose()}>
      {creditId && <ConversionLoader key={creditId} creditId={creditId} onClose={onClose} />}
    </FormDialog>
  );
}
