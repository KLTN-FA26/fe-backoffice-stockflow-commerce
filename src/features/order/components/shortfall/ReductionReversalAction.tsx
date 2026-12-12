"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Undo2 } from "lucide-react";

import { SHORTFALL_LABELS, SHORTFALL_LIMITS } from "@/constants";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";

import {
  REVERSAL_FIELD_ERRORS,
  SHORTFALL_STALE_CODES,
  shortfallErrorView,
} from "../../shortfall-card-errors";
import { useReverseReduction } from "../../shortfall-card-queries";
import { reductionReversalSchema } from "../../shortfall-card-schemas";
import { OrderRefusalAlert } from "../OrderRefusalAlert";
import { NoteField } from "../ReasonDialogFields";
import { useOrderActionErrors } from "../useOrderActionErrors";
import { usePendingSafeDialog } from "../usePendingSafeDialog";

import type { ReductionReversalValues, ShortfallCard } from "../../shortfall-card-schemas";

const R = SHORTFALL_LABELS.reversal;

type Target = Pick<ShortfallCard, "orderId" | "reductionId" | "version">;

/**
 * "Huỷ bớt" (TT-9, docs 17 §4.16 bước 73): hoàn nguyên phần đã bớt trước khi kho sửa kết quả giao làm tăng số thùng nhận
 * (BE chặn sửa bằng 409 SHORTFALL_REDUCTION_IN_PLACE). Lý do bắt buộc. UI-only — Backend phải re-check.
 */
export function ReductionReversalAction({ card }: { card: Target }) {
  const mutation = useReverseReduction();
  const dialog = usePendingSafeDialog(mutation.isPending);
  if (!card.reductionId) return null;
  const reductionId = card.reductionId;
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={dialog.show}>
        <Undo2 className="size-3.5" aria-hidden="true" /> {R.button}
      </Button>
      <FormDialog open={dialog.open} onOpenChange={dialog.onOpenChange}>
        <ReversalForm
          target={{ orderId: card.orderId, reductionId, version: card.version }}
          mutation={mutation}
          onClose={dialog.close}
        />
      </FormDialog>
    </>
  );
}

function ReversalForm({
  target,
  mutation,
  onClose,
}: {
  target: { orderId: string; reductionId: string; version: number | null };
  mutation: ReturnType<typeof useReverseReduction>;
  onClose: () => void;
}) {
  const form = useForm<{ reason: string }, unknown, ReductionReversalValues>({
    resolver: zodResolver(reductionReversalSchema),
    mode: "onTouched",
    defaultValues: { reason: "" },
  });
  const reason = useWatch({ control: form.control, name: "reason" });
  const errors = useOrderActionErrors(
    (error) => shortfallErrorView(error, "reverse"),
    SHORTFALL_STALE_CODES,
    onClose,
    {
      map: REVERSAL_FIELD_ERRORS,
      setError: (field, message) => form.setError(field, { type: "server", message }),
    },
  );
  const submit = form.handleSubmit((values) => {
    if (!errors.beginSubmit()) return;
    errors.clearRefusal();
    const variables = { ...target, ...values };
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
      title={R.title}
      description={R.description}
      submitLabel={R.submit}
      danger
      canSubmit={form.formState.isValid}
      isPending={mutation.isPending}
      error={null}
      onSubmit={() => void submit()}
      onCancel={onClose}
    >
      <NoteField
        label={R.reason}
        placeholder={R.reasonPlaceholder}
        value={reason}
        max={SHORTFALL_LIMITS.reversalReasonMax}
        required
        autoFocus
        hint={null}
        error={form.formState.errors.reason?.message}
        onChange={(next) =>
          form.setValue("reason", next, { shouldValidate: true, shouldTouch: true })
        }
      />
      {errors.refusal && <OrderRefusalAlert view={errors.refusal} />}
    </FormDialogBody>
  );
}
