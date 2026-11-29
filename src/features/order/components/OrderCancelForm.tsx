"use client";

import { AlertTriangle } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { FormDialogBody } from "@/components/shared/FormDialog";

import { formatMoney } from "@/lib/format";

import type { useAdminCancelOrder } from "../mutations";

import { CancelReasonFields } from "./cancellation/CancelReasonFields";
import { CancellationFeeFields } from "./cancellation/CancellationFeeFields";
import { useCancelOrderForm } from "./cancellation/useCancelOrderForm";
import type { CancelOrder } from "./cancellation/useCancelOrderForm";
import { OrderRefusalAlert } from "./OrderRefusalAlert";

export type { CancelOrder };

/**
 * Form huỷ đơn admin (mã lý do, ghi chú, phí giữ lại + bên chịu phí) — trong `FormDialog` của OrderCancelAction.
 *
 * Ô phí (FB-STAFF, owner 29/11; docs 17 §4.8 bước 30, D50): không phí / % số tiền đã thu / số tiền thoả thuận, và khi có
 * phí thì BẮT BUỘC chọn "Bên chịu phí" (Khách / Công ty), không chọn sẵn. Cùng ô với form duyệt yêu cầu huỷ
 * (`CancellationFeeFields`). BE chỉ cho giữ phí khi đã bắt đầu in (`Order#cancel`, CANCELLATION_FEE_BEFORE_PRINTING)
 * nhưng `OrderResponse` không trả mốc bắt đầu in (`printingStartedAt` chỉ có trong domain BE) → FE không đoán, không
 * khoá ô: BE quyết và lỗi được map về hộp thoại.
 */
export function CancelForm({
  order,
  mutation,
  onClose,
}: {
  order: CancelOrder;
  /** Của `OrderCancelAction` — dialog cần biết đang gửi để không cho đóng (usePendingSafeDialog). */
  mutation: ReturnType<typeof useAdminCancelOrder>;
  onClose: () => void;
}) {
  const {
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
  } = useCancelOrderForm(order, mutation, onClose);

  return (
    <FormDialogBody
      title="Huỷ đơn hàng"
      description={`Huỷ đơn ${order.orderNumber}? Hành động này không thể hoàn tác.`}
      submitLabel={UI_LABELS.order.actions.cancel}
      danger
      canSubmit={form.formState.isValid && fee.canSubmit}
      isPending={isPending}
      error={null}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      {consequence && (
        <p className="text-ink-secondary flex gap-1.5 text-xs">
          <AlertTriangle className="text-warning mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {consequence}
        </p>
      )}
      <CancelReasonFields form={form} reasonCode={reasonCode} noteError={noteError} />
      <CancellationFeeFields fee={fee} errors={feeErrors} />
      {/* Không giữ phí, hoặc công ty chịu phí → BE tạo refund PENDING cho toàn bộ khoản đã thu; kế toán xử lý chi trả */}
      {paid > 0 && (fee.mode === "none" || fee.feeBearer === "COMPANY") && (
        <p className="text-ink-secondary text-xs">
          Khi huỷ đơn, hệ thống sẽ tạo yêu cầu hoàn tiền cho toàn bộ số tiền đã thu (
          {formatMoney(paid, paidCurrency)}). Yêu cầu này cần kế toán xử lý; việc huỷ đơn không đồng
          nghĩa tiền đã được hoàn.
        </p>
      )}
      {refusal && <OrderRefusalAlert view={refusal} />}
    </FormDialogBody>
  );
}
