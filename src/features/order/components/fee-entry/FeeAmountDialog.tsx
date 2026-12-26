"use client";

import { useId, useState } from "react";

import { ADMIN_ROUTES, CUSTOMER_FAULT_FEE_LABELS as L, ORDER_PERMISSIONS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { newIdempotencyKey } from "@/lib/api/idempotency";
import { useCan } from "@/lib/auth/components/Can";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { toast } from "@/components/shared/Toast";

import { feeAmountError } from "../../fee-entry-schemas";

type ErrorCode = keyof typeof L.errors;
const isKnownCode = (code: string): code is ErrorCode => code in L.errors;
const STALE: readonly string[] = L.staleCodes;

/** Lỗi BE → câu Việt theo `error.code`; mã lạ → câu chung kèm mã truy vết. */
function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    if (isKnownCode(error.code)) return L.errors[error.code];
    if (error.code === "VALIDATION_FAILED") return L.amountInvalid;
    return error.traceId ? `${L.failedTitle} (${error.traceId})` : L.failedTitle;
  }
  return L.failedTitle;
}

/**
 * Hộp thoại nhập phí MỘT lần (HOP-DONG-API-L6 §D, §E): số nguyên VND chưa thuế, 0 được. `submit` nhận số tiền và
 * Idempotency-Key của lần mở này, trả Promise của mutation. Lỗi "đã có người nhập / không còn chờ" đóng hộp thoại (danh
 * sách tự tải lại qua invalidation); lỗi khác giữ hộp thoại kèm câu lỗi. Ghi xong phí lớn hơn 0 thì toast có đường sang đợt
 * thanh toán của đơn, nơi khoản phí vừa ghi thành một đợt phải thu. UI-only — Backend phải re-check.
 */
export function FeeAmountDialog({
  title,
  description,
  orderId,
  open,
  isPending,
  onClose,
  submit,
}: {
  title: string;
  description?: string;
  orderId: string;
  open: boolean;
  isPending: boolean;
  onClose: () => void;
  submit: (amount: number, idempotencyKey: string) => Promise<unknown>;
}) {
  const id = useId();
  const [amount, setAmount] = useState("");
  const [touched, setTouched] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [key] = useState(newIdempotencyKey);
  const canOpenOrder = useCan(ORDER_PERMISSIONS.viewPage);
  const invalid = feeAmountError(amount);
  const shown = touched ? (invalid ?? undefined) : undefined;
  const send = () => {
    setTouched(true);
    if (invalid) return;
    setRefusal(null);
    submit(Number(amount), key).then(
      () => {
        const charged = Number(amount) > 0;
        toast.success(L.success, undefined, {
          action:
            charged && canOpenOrder
              ? { label: L.openInstallments, href: ADMIN_ROUTES.orders.payment(orderId) }
              : undefined,
        });
        onClose();
      },
      (error: unknown) => {
        if (error instanceof ApiError && STALE.includes(error.code)) {
          toast.error(errorText(error));
          onClose();
          return;
        }
        setRefusal(errorText(error));
      },
    );
  };
  return (
    <FormDialog open={open} onOpenChange={(next) => !next && !isPending && onClose()}>
      <FormDialogBody
        title={title}
        description={description}
        submitLabel={L.submit}
        canSubmit={invalid === null}
        isPending={isPending}
        error={refusal}
        onSubmit={send}
        onCancel={onClose}
      >
        <FormField id={id} label={L.amount} required error={shown}>
          <MoneyInput
            {...fieldA11y(id, shown)}
            value={amount}
            autoFocus
            onBlur={() => setTouched(true)}
            onChange={(next) => setAmount(next)}
          />
        </FormField>
      </FormDialogBody>
    </FormDialog>
  );
}
