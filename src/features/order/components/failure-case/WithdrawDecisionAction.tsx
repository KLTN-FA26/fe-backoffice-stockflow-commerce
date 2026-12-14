"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Undo2 } from "lucide-react";

import { FAILURE_CASE_LABELS, FAILURE_CASE_LIMITS } from "@/constants";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import {
  FAILURE_WITHDRAW_FIELD_ERRORS,
  FAILURE_WITHDRAW_STALE_CODES,
  deliveryFailureErrorView,
} from "../../delivery-failure-errors";
import { useWithdrawFailureDecision } from "../../delivery-failure-mutations";
import { withdrawDecisionSchema } from "../../failure-case-input-schemas";
import { OrderRefusalAlert } from "../OrderRefusalAlert";
import { NoteField } from "../ReasonDialogFields";
import { useOrderActionErrors } from "../useOrderActionErrors";
import { usePendingSafeDialog } from "../usePendingSafeDialog";

import type { DeliveryFailureCase } from "../../delivery-failure-schemas";
import type { WithdrawDecisionValues } from "../../failure-case-input-schemas";

const W = FAILURE_CASE_LABELS.withdraw;

interface Target {
  failure: Pick<DeliveryFailureCase, "orderId" | "caseId" | "version">;
  decisionId: string;
  /** Phí giao lại của quyết định đã định dạng (kèm thuế); null = quyết định không có phí. */
  fee: string | null;
}

/**
 * "Rút quyết định" giao lại trước khi kho release (docs 17 §4.15 bước 67): ca về "Chờ Sale quyết định". GT-44 (hợp đồng
 * API P8 §L2): quyết định có phí → khoản phí giao lại của nó bị huỷ, phần khách đã trả thành số tiền phải trả khách
 * (`FEE_CANCELLED`). UI-only — Backend phải re-check (409 DELIVERY_FAILURE_ALREADY_RELEASED).
 */
export function WithdrawDecisionAction({ target }: { target: Target }) {
  const mutation = useWithdrawFailureDecision();
  const dialog = usePendingSafeDialog(mutation.isPending);
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={dialog.show}>
        <Undo2 className="size-3.5" aria-hidden="true" /> {W.button}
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
  mutation: ReturnType<typeof useWithdrawFailureDecision>;
  onClose: () => void;
}) {
  const form = useForm<{ reason: string }, unknown, WithdrawDecisionValues>({
    resolver: zodResolver(withdrawDecisionSchema),
    mode: "onTouched",
    defaultValues: { reason: "" },
  });
  const reason = useWatch({ control: form.control, name: "reason" });
  const errors = useOrderActionErrors(
    (error) => deliveryFailureErrorView(error, "withdraw"),
    FAILURE_WITHDRAW_STALE_CODES,
    onClose,
    {
      map: FAILURE_WITHDRAW_FIELD_ERRORS,
      setError: (field, message) => form.setError(field, { type: "server", message }),
    },
  );
  const submit = form.handleSubmit((values) => {
    if (!errors.beginSubmit()) return;
    errors.clearRefusal();
    const variables = {
      orderId: target.failure.orderId,
      caseId: target.failure.caseId,
      decisionId: target.decisionId,
      version: target.failure.version ?? null,
      ...values,
    };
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
      title={W.title}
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
        label={W.reason}
        placeholder={W.reasonPlaceholder}
        value={reason}
        max={FAILURE_CASE_LIMITS.withdrawReasonMax}
        required
        autoFocus
        hint={null}
        error={form.formState.errors.reason?.message}
        onChange={(next) =>
          form.setValue("reason", next, { shouldValidate: true, shouldTouch: true })
        }
      />
      {target.fee && (
        <Notice tone="warning">
          <p className="font-medium">{W.feeCancelled(target.fee)}</p>
          <p className="mt-1">{W.feePaidBecomesPayable}</p>
        </Notice>
      )}
      {errors.refusal && <OrderRefusalAlert view={errors.refusal} />}
    </FormDialogBody>
  );
}
