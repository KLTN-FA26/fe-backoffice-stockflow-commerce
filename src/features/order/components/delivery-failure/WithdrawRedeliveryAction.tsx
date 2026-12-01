"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Undo2 } from "lucide-react";

import { REDELIVERY_LABELS, REDELIVERY_LIMITS } from "@/constants";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";

import { useWithdrawRedelivery } from "../../delivery-failure-mutations";
import {
  WITHDRAW_FIELD_ERRORS,
  WITHDRAW_STALE_CODES,
  withdrawErrorView,
} from "../../redelivery-errors";
import { withdrawRedeliverySchema } from "../../redelivery-schemas";
import { OrderRefusalAlert } from "../OrderRefusalAlert";
import { NoteField } from "../ReasonDialogFields";
import { useOrderActionErrors } from "../useOrderActionErrors";
import { usePendingSafeDialog } from "../usePendingSafeDialog";

import type { DeliveryFailureCase } from "../../delivery-failure-schemas";
import type { WithdrawRedeliveryValues } from "../../redelivery-schemas";

const W = REDELIVERY_LABELS.withdraw;

type Target = Pick<DeliveryFailureCase, "orderId" | "orderNumber" | "caseId">;

/**
 * "Rút quyết định giao lại" (§2.C''): chỉ khi `decisionOptions` có `WITHDRAW` (ca `REDELIVERY` chưa release). Ca về `OPEN`,
 * xoá nguyên nhân / cách giao / phí, đơn lại tạm giữ; hạn trả lời KHÔNG tính lại. UI-only — Backend phải re-check
 * (`sales-order-holds:UPDATE`, DELIVERY_FAILURE_INVALID_TRANSITION).
 */
export function WithdrawRedeliveryAction({ target }: { target: Target }) {
  const mutation = useWithdrawRedelivery();
  const dialog = usePendingSafeDialog(mutation.isPending);
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={dialog.show}>
        <Undo2 className="size-3.5" aria-hidden="true" /> {REDELIVERY_LABELS.actions.WITHDRAW}
      </Button>
      <FormDialog open={dialog.open} onOpenChange={dialog.onOpenChange}>
        <WithdrawForm target={target} mutation={mutation} onClose={dialog.close} />
      </FormDialog>
    </>
  );
}

function WithdrawForm({
  target,
  mutation,
  onClose,
}: {
  target: Target;
  mutation: ReturnType<typeof useWithdrawRedelivery>;
  onClose: () => void;
}) {
  const form = useForm<{ note: string }, unknown, WithdrawRedeliveryValues>({
    resolver: zodResolver(withdrawRedeliverySchema),
    mode: "onTouched",
    defaultValues: { note: "" },
  });
  const note = useWatch({ control: form.control, name: "note" });
  const errors = useOrderActionErrors(withdrawErrorView, WITHDRAW_STALE_CODES, onClose, {
    map: WITHDRAW_FIELD_ERRORS,
    setError: (field, message) => form.setError(field, { type: "server", message }),
  });
  const submit = form.handleSubmit((values) => {
    if (!errors.beginSubmit()) return;
    errors.clearRefusal();
    const variables = { orderId: target.orderId, caseId: target.caseId, ...values };
    mutation.mutate(
      { ...variables, idempotencyKey: errors.idempotencyKeyFor(variables) },
      {
        onSuccess: () => {
          errors.finishAttempt();
          onClose();
        },
        onError: errors.onError,
      },
    );
  });
  return (
    <FormDialogBody
      title={W.title(target.orderNumber)}
      description={W.description}
      submitLabel={W.submit}
      danger
      canSubmit={form.formState.isValid}
      isPending={mutation.isPending}
      error={null}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      <NoteField
        label={W.note}
        placeholder={W.notePlaceholder}
        value={note}
        max={REDELIVERY_LIMITS.noteMax}
        required
        autoFocus
        hint={null}
        error={form.formState.errors.note?.message}
        onChange={(next) =>
          form.setValue("note", next, { shouldValidate: true, shouldTouch: true })
        }
      />
      {errors.refusal && <OrderRefusalAlert view={errors.refusal} />}
    </FormDialogBody>
  );
}
