"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import {
  ORDER_CANCELLATION_REASON_CODES,
  ORDER_CANCELLATION_REASON_LABELS,
  ORDER_LIMITS,
  UI_LABELS,
} from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { FormDialogBody } from "@/components/shared/FormDialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { Textarea } from "@/components/ui/textarea";

import { useCan } from "@/lib/auth";
import { formatMoney } from "@/lib/format";

import { adminCancelOrderSchema } from "../action-schemas";
import { ADMIN_CANCEL_FIELD_ERRORS, adminCancelErrorView } from "../errors";
import { ADMIN_CANCEL_FORM_DEFAULTS, adminCancelFormSchema } from "../form-schemas";
import type { useAdminCancelOrder } from "../mutations";
import { useOrderInstallmentsSummary } from "../queries";
import { cancelConsequence } from "../selectors";

import { CancellationFeeFields } from "./cancellation/CancellationFeeFields";
import { useCancellationFee } from "./cancellation/useCancellationFee";
import { FormFieldError, RequiredMark } from "./FormFieldError";
import { OrderRefusalAlert } from "./OrderRefusalAlert";
import { STALE_CODES, useOrderActionErrors } from "./useOrderActionErrors";

import type { AdminCancelFormValues } from "../form-schemas";
import type { ReasonDialogErrors } from "./useReasonDialogValidation";
import type { AdminCancelOrderInput, Order } from "../types";

export type CancelOrder = Pick<
  Order,
  "orderId" | "orderNumber" | "status" | "statusBeforeHold" | "currency"
>;

const LABEL = "text-ink-secondary text-xs font-medium";

/**
 * Chỉ các ô form này có — fieldErrors của ô khác (retainedPercent, agreedFee.*) không gắn được vào ô
 * nào nên đi vào thông báo chung (không được mất lặng lẽ).
 */
const CANCEL_FORM_FIELD_ERRORS = {
  reasonCode: ADMIN_CANCEL_FIELD_ERRORS.reasonCode,
  note: ADMIN_CANCEL_FIELD_ERRORS.note,
} as const;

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
      <div className="grid gap-1.5">
        <Label htmlFor="cancel-reason-code" className={LABEL}>
          Lý do huỷ <RequiredMark />
        </Label>
        <Controller
          control={form.control}
          name="reasonCode"
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value);
                // Ghi chú bắt buộc hay không phụ thuộc mã lý do → kiểm lại ô ghi chú ngay
                void form.trigger("note");
              }}
            >
              <SelectTrigger
                id="cancel-reason-code"
                autoFocus
                aria-required="true"
                aria-invalid={errors.reasonCode ? true : undefined}
                aria-describedby={errors.reasonCode ? "cancel-reason-code-error" : undefined}
                className="w-full"
              >
                <SelectValue placeholder="Chọn lý do huỷ" />
              </SelectTrigger>
              <SelectContent>
                {ORDER_CANCELLATION_REASON_CODES.map((code) => (
                  <SelectItem key={code} value={code}>
                    {ORDER_CANCELLATION_REASON_LABELS[code]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <FormFieldError id="cancel-reason-code-error" message={errors.reasonCode?.message} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="cancel-note" className={LABEL}>
          Ghi chú {reasonCode === "OTHER" && <RequiredMark />}
        </Label>
        <Textarea
          id="cancel-note"
          maxLength={ORDER_LIMITS.cancelNoteMax}
          rows={3}
          aria-required={reasonCode === "OTHER" || undefined}
          aria-invalid={noteError ? true : undefined}
          aria-describedby={noteError ? "cancel-note-error" : undefined}
          {...form.register("note")}
        />
        <FormFieldError id="cancel-note-error" message={noteError} />
      </div>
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
