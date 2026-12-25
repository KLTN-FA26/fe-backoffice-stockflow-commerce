"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";
import { useForm } from "react-hook-form";

import { ORDER_LIMITS, UI_LABELS } from "@/constants";
import { ActionTrigger } from "@/components/shared/ObjectActions";
import { statusLabelVi } from "@/lib/status-map";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { toast } from "@/components/shared/Toast";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { CREDIT_APPROVAL_FIELD_ERRORS, creditDecisionErrorView } from "../../errors";
import { CREDIT_APPROVAL_FORM_DEFAULTS, creditApprovalFormSchema } from "../../form-schemas";
import { useApproveCreditHold } from "../../mutations";
import { FormFieldError, RequiredMark } from "../FormFieldError";
import { OrderRefusalAlert } from "../OrderRefusalAlert";
import { STALE_CODES, useOrderActionErrors } from "../useOrderActionErrors";
import { usePendingSafeDialog } from "../usePendingSafeDialog";

import { CreditPositionPanel } from "./CreditPositionPanel";
import { useCustomerCreditPosition } from "./useCustomerCreditPosition";

import type { CreditApprovalFormValues } from "../../form-schemas";
import type { CreditApprovalInput } from "../../types";
import type { CreditHoldTarget } from "./types";

/**
 * Duyệt tín dụng (docs 15 §4.3, BE `CreditDecisionRequest {note}`) → đơn Chờ thanh toán (còn đợt khi ký chưa
 * trả) hoặc Đã xác nhận — hiện đúng trạng thái BE trả. Chỉ người có
 * `sales-order-credit-holds:APPROVE` (ACCOUNTANT) thấy nút — gate ở `allowedOrderActions`
 * (UI-only, Backend phải re-check: CreditHoldController @RequiresPermission APPROVE).
 * `compact`: trong hàng bảng — nhãn ngắn, aria-label kèm mã đơn để phân biệt giữa các hàng.
 */
export function CreditApproveAction({
  order,
  compact = false,
}: {
  order: CreditHoldTarget;
  compact?: boolean;
}) {
  const { show, dialog } = useCreditApproveDialog(order);
  const label = UI_LABELS.order.actions.creditApprove;
  return (
    <>
      {compact ? (
        <Button
          type="button"
          size="sm"
          aria-label={`${label} đơn ${order.orderNumber}`}
          className="rounded-[var(--r-sm)]"
          onClick={show}
        >
          <CheckCircle2 className="size-3.5" /> Duyệt
        </Button>
      ) : (
        // Trên header đối tượng của đơn: nút chính hoặc mục menu "⋯"
        <ActionTrigger icon={CheckCircle2} label={label} onClick={show} />
      )}
      {dialog}
    </>
  );
}

/** Dialog duyệt tín dụng + hàm mở — hàng đợi gọi từ menu "⋯" của dòng. */
export function useCreditApproveDialog(order: CreditHoldTarget) {
  // Mutation ở đây (không ở form) để Esc / bấm ra ngoài không đóng dialog khi đang gửi
  const mutation = useApproveCreditHold();
  const dialog = usePendingSafeDialog(mutation.isPending);
  return {
    show: dialog.show,
    isPending: mutation.isPending,
    dialog: (
      <FormDialog open={dialog.open} onOpenChange={dialog.onOpenChange}>
        <ApproveForm order={order} mutation={mutation} onClose={dialog.close} />
      </FormDialog>
    ),
  };
}

function ApproveForm({
  order,
  mutation,
  onClose,
}: {
  order: CreditHoldTarget;
  mutation: ReturnType<typeof useApproveCreditHold>;
  onClose: () => void;
}) {
  const { mutate: approve, isPending } = mutation;
  const position = useCustomerCreditPosition(order.customerId);
  const form = useForm<CreditApprovalFormValues, unknown, CreditApprovalInput>({
    resolver: zodResolver(creditApprovalFormSchema),
    mode: "onTouched",
    defaultValues: CREDIT_APPROVAL_FORM_DEFAULTS,
  });
  const { refusal, clearRefusal, onError, beginSubmit, idempotencyKeyFor, finishAttempt } =
    useOrderActionErrors(creditDecisionErrorView, STALE_CODES.credit, onClose, {
      map: CREDIT_APPROVAL_FIELD_ERRORS,
      setError: (field, message) => form.setError(field, { type: "server", message }),
    });
  const noteError = form.formState.errors.note?.message;

  const submit = form.handleSubmit((input) => {
    if (!beginSubmit()) return;
    clearRefusal();
    // Một lần bấm = một request; cùng nội dung bấm lại sau lỗi tạm thời → cùng Idempotency-Key
    const variables = { id: order.orderId, ...input };
    approve(
      { ...variables, idempotencyKey: idempotencyKeyFor(variables) },
      {
        onSuccess: (saved) => {
          finishAttempt();
          toast.info(
            // Trạng thái chưa có nhãn → câu không nêu trạng thái, không lộ mã tiếng Anh (BO-UX-6)
            statusLabelVi(saved.status, "order")
              ? `Đơn ${saved.orderNumber} chuyển sang: ${statusLabelVi(saved.status, "order")}.`
              : `Đơn ${saved.orderNumber} đã được duyệt công nợ.`,
          );
          onClose();
        },
        onError,
      },
    );
  });

  return (
    <FormDialogBody
      title="Duyệt tín dụng"
      description={`Cho đơn ${order.orderNumber} đi tiếp. Đơn chuyển sang Chờ thanh toán nếu còn đợt khi ký chưa trả, không thì Đã xác nhận.`}
      submitLabel="Duyệt"
      canSubmit={form.formState.isValid}
      isPending={isPending}
      error={null}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="credit-approve-note" className={FIELD_LABEL_CLASS}>
          <span>
            Ghi chú duyệt <RequiredMark />
          </span>
        </Label>
        <Textarea
          id="credit-approve-note"
          maxLength={ORDER_LIMITS.creditNoteMax}
          autoFocus
          rows={3}
          aria-required="true"
          aria-invalid={noteError ? true : undefined}
          aria-describedby={noteError ? "credit-approve-note-error" : undefined}
          className={FORM_TEXTAREA_CLASS}
          {...form.register("note")}
        />
        <FormFieldError id="credit-approve-note-error" message={noteError} />
      </div>
      {/* Tham khảo để quyết định — duyệt chỉ cần ghi chú (BE CreditDecisionRequest), không chờ */}
      <CreditPositionPanel state={position} />
      {refusal && <OrderRefusalAlert view={refusal} />}
    </FormDialogBody>
  );
}
