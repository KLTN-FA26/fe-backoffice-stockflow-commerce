"use client";

import { useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { OFFSET_RECEIPT_LABELS as O } from "@/constants/labels-payment-credit";
import { PAYMENT_LIMITS } from "@/constants/payment";

import { buildOffsetReceiptInputSchema } from "../../credit-input-schemas";
import { useCustomerCredits } from "../../credit-queries";
import { offsetCreditsFor, offsetInstallmentsFor, offsetMax } from "../../credit-selectors";
import { usePayableInstallmentsOf } from "../../queries";

import type { Installment, OffsetReceiptFormValues, OffsetReceiptInput } from "../../types";

/** Chữ của hai ô chọn (khoản trừ, đợt) trên `OptionCombobox`. */
export const offsetComboText = (label: string, placeholder: string, empty: string) => ({
  ariaLabel: label,
  placeholder,
  search: placeholder,
  loading: O.creditsLoading,
  empty,
  failed: O.creditsFailed,
  retry: O.retry,
});

/**
 * Form phiếu thu đối trừ mở từ một đợt / khoản phí (docs 15 §4.2 bước 6c, BR-36): khoản trừ còn mở của CÙNG khách, không
 * sinh từ đơn của đợt; đợt được trả chọn lại được trong các đợt và khoản phí (TT-22) còn nhận tiền của khách, đơn khác đơn
 * nguồn của khoản trừ. Chọn khoản trừ / đợt thì số tiền điền sẵn trần min(còn lại, còn phải thu).
 */
export function useOffsetReceiptForm(initial: Installment) {
  const credits = useCustomerCredits({
    customerId: initial.customerId,
    status: "OPEN",
    page: 0,
    size: PAYMENT_LIMITS.pageSizeMax,
  });
  const payable = usePayableInstallmentsOf(initial.customerId, PAYMENT_LIMITS.pageSizeMax);
  const allInstallments = useMemo(
    () => [
      initial,
      ...(payable.data?.items ?? []).filter((i) => i.installmentId !== initial.installmentId),
    ],
    [payable.data, initial],
  );
  const allCredits = useMemo(() => credits.data?.items ?? [], [credits.data]);
  const creditOf = (id: string) => allCredits.find((c) => c.creditId === id);
  const installmentOf = (id: string) => allInstallments.find((i) => i.installmentId === id);
  const schema = useMemo(
    () =>
      buildOffsetReceiptInputSchema((creditId, installmentId) => {
        const credit = allCredits.find((c) => c.creditId === creditId);
        const installment = allInstallments.find((i) => i.installmentId === installmentId);
        return credit && installment ? offsetMax(credit, installment) : undefined;
      }),
    [allCredits, allInstallments],
  );
  const form = useForm<OffsetReceiptFormValues, unknown, OffsetReceiptInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      customerId: initial.customerId,
      customerCreditId: "",
      installmentId: initial.installmentId,
      amount: "",
      note: "",
    },
  });
  const creditId = useWatch({ control: form.control, name: "customerCreditId" });
  const installmentId = useWatch({ control: form.control, name: "installmentId" });
  const credit = creditOf(creditId) ?? null;
  const installment = installmentOf(installmentId) ?? null;

  /** Đổi một trong hai lựa chọn → số tiền về trần của cặp mới. */
  const fill = (nextCredit: string, nextInstallment: string) => {
    const c = creditOf(nextCredit);
    const i = installmentOf(nextInstallment);
    if (c && i) form.setValue("amount", String(offsetMax(c, i)), { shouldValidate: true });
  };
  return {
    form,
    credit,
    installment,
    creditChoices: installment ? offsetCreditsFor(allCredits, installment) : allCredits,
    installmentChoices: offsetInstallmentsFor(allInstallments, credit),
    max: credit && installment ? offsetMax(credit, installment) : null,
    creditsLoading: credits.isPending,
    creditsFailed: credits.isError,
    retryCredits: () => void credits.refetch(),
    selectCredit: (id: string) => {
      form.setValue("customerCreditId", id, { shouldValidate: true });
      fill(id, installmentId);
    },
    selectInstallment: (id: string) => {
      form.setValue("installmentId", id, { shouldValidate: true });
      fill(creditId, id);
    },
  };
}
