"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { useCan } from "@/lib/auth";

import { adminCancelOrderSchema } from "../../action-schemas";
import { ADMIN_CANCEL_FIELD_ERRORS, adminCancelErrorView } from "../../errors";
import { ADMIN_CANCEL_FORM_DEFAULTS, adminCancelFormSchema } from "../../form-schemas";
import type { useAdminCancelOrder } from "../../mutations";
import { useOrderInstallmentsSummary } from "../../queries";
import { cancelConsequence } from "../../selectors";

import { STALE_CODES, useOrderActionErrors } from "../useOrderActionErrors";
import { useCancellationFee } from "./useCancellationFee";

import type { AdminCancelFormValues } from "../../form-schemas";
import type { ReasonDialogErrors } from "../useReasonDialogValidation";
import type { AdminCancelOrderInput, Order } from "../../types";

export type CancelOrder = Pick<
  Order,
  "orderId" | "orderNumber" | "status" | "statusBeforeHold" | "currency"
>;

/**
 * Chỉ các ô form này có — fieldErrors của ô khác (retainedPercent, agreedFee.*) không gắn được vào ô
 * nào nên đi vào thông báo chung (không được mất lặng lẽ).
 */
const CANCEL_FORM_FIELD_ERRORS = {
  reasonCode: ADMIN_CANCEL_FIELD_ERRORS.reasonCode,
  note: ADMIN_CANCEL_FIELD_ERRORS.note,
} as const;

/**
 * Trạng thái + gửi của form huỷ đơn admin (OrderCancelForm): react-hook-form cho mã lý do/ghi chú, ô phí
 * (`useCancellationFee`), kiểm phí bằng schema của body, đúng một request mỗi lần bấm, lỗi BE map về hộp thoại.
 */
export function useCancelOrderForm(
  order: CancelOrder,
  mutation: ReturnType<typeof useAdminCancelOrder>,
  onClose: () => void,
) {
  const { mutate: adminCancel, isPending } = mutation;
  const form = useForm<AdminCancelFormValues, unknown, AdminCancelOrderInput>({
    resolver: zodResolver(adminCancelFormSchema),
    mode: "onChange",
    defaultValues: ADMIN_CANCEL_FORM_DEFAULTS,
  });
  const { refusal, clearRefusal, onError, beginSubmit, idempotencyKeyFor, finishAttempt } =
    useOrderActionErrors(adminCancelErrorView, STALE_CODES.cancel, onClose, {
      map: CANCEL_FORM_FIELD_ERRORS,
      setError: (field, message) => form.setError(field, { type: "server", message }),
    });
  const reasonCode = useWatch({ control: form.control, name: "reasonCode" });
  const { errors } = form.formState;
  const fee = useCancellationFee();
  // Lỗi của ô phí chỉ đúng khi giá trị chưa đổi kể từ lần gửi (người dùng đang sửa thì ẩn).
  const feeStamp = JSON.stringify(fee.values);
  const [feeValidation, setFeeValidation] = useState<{
    stamp: string;
    errors: ReasonDialogErrors;
  }>({ stamp: "", errors: {} });
  const feeErrors = feeValidation.stamp === feeStamp ? feeValidation.errors : {};
  // "Đã thu" từ các đợt thanh toán (`GET /installments/orders/{id}`) — `OrderResponse` không còn `paidAmount` (4B-10,
  // WF-05 BO-08). Không có quyền đọc đợt / chưa có hợp đồng / đang tải → không nói số, không đoán 0.
  const canReadInstallments = useCan(PAYMENT_INSTALLMENT_PERMISSIONS.read);
  const installments = useOrderInstallmentsSummary(order.orderId, { enabled: canReadInstallments });
  const paid = canReadInstallments ? (installments.data?.paid ?? 0) : 0;
  const paidCurrency = installments.data?.currency ?? order.currency;
  const consequence = cancelConsequence(order.status, order.statusBeforeHold);
  // Lỗi "OTHER cần ghi chú" chỉ hiện khi đã chọn OTHER (BE Order#cancelByAdmin); lỗi máy chủ
  // trả về cho ô ghi chú (vd quá dài) thì luôn hiện
  const noteError =
    reasonCode === "OTHER" || errors.note?.type === "server" ? errors.note?.message : undefined;

  const submit = form.handleSubmit((formInput) => {
    // Phí gộp vào input rồi kiểm bằng đúng schema của body (D50: có phí thì phải có bên chịu phí).
    const parsed = adminCancelOrderSchema.safeParse({ ...formInput, ...fee.values });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        next[issue.path.join(".") || "agreedFee"] ??= issue.message;
      }
      setFeeValidation({ stamp: feeStamp, errors: next });
      return;
    }
    const input = parsed.data;
    if (!beginSubmit()) return;
    clearRefusal();
    // Một lần bấm = một request; cùng nội dung bấm lại sau lỗi tạm thời → cùng Idempotency-Key
    const variables = { id: order.orderId, ...input };
    adminCancel(
      { ...variables, idempotencyKey: idempotencyKeyFor(variables) },
      {
        onSuccess: () => {
          finishAttempt();
          onClose();
        },
        onError,
      },
    );
  });

  return {
    form,
    fee,
    feeErrors,
    refusal,
    isPending,
    reasonCode,
    noteError,
    paid,
    paidCurrency,
    consequence,
    submit,
  };
}
