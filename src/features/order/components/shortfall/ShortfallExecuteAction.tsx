"use client";

import { PlayCircle } from "lucide-react";

import { SHORTFALL_LABELS } from "@/constants";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";

import { SHORTFALL_STALE_CODES, shortfallErrorView } from "../../shortfall-card-errors";
import { useExecuteShortfallCard } from "../../shortfall-card-queries";
import { OrderRefusalAlert } from "../OrderRefusalAlert";
import { useOrderActionErrors } from "../useOrderActionErrors";
import { usePendingSafeDialog } from "../usePendingSafeDialog";

import type { ShortfallCard } from "../../shortfall-card-schemas";

const E = SHORTFALL_LABELS.execute;

type Target = Pick<ShortfallCard, "orderId" | "cardId" | "version" | "choice">;

/**
 * "Thực hiện" hướng đã có của thẻ (docs 17 §4.16 bước 73): bớt → giảm dòng đơn + đợt giao; giao bù → tạo shipment giao bù
 * của đợt cũ. Hỏi xác nhận vì không tự hoàn tác (huỷ bớt chỉ khi kết quả giao được sửa tăng). UI-only — BE re-check.
 */
export function ShortfallExecuteAction({
  card,
  choiceLabel,
}: {
  card: Target;
  choiceLabel: string;
}) {
  const mutation = useExecuteShortfallCard();
  const dialog = usePendingSafeDialog(mutation.isPending);
  return (
    <>
      <Button type="button" size="sm" onClick={dialog.show}>
        <PlayCircle className="size-3.5" aria-hidden="true" /> {E.button}
      </Button>
      <FormDialog open={dialog.open} onOpenChange={dialog.onOpenChange}>
        <ExecuteBody
          card={card}
          choiceLabel={choiceLabel}
          mutation={mutation}
          onClose={dialog.close}
        />
      </FormDialog>
    </>
  );
}

function ExecuteBody({
  card,
  choiceLabel,
  mutation,
  onClose,
}: {
  card: Target;
  choiceLabel: string;
  mutation: ReturnType<typeof useExecuteShortfallCard>;
  onClose: () => void;
}) {
  const errors = useOrderActionErrors(
    (error) => shortfallErrorView(error, "execute"),
    SHORTFALL_STALE_CODES,
    onClose,
  );
  const submit = () => {
    if (!errors.beginSubmit()) return;
    errors.clearRefusal();
    const variables = { orderId: card.orderId, cardId: card.cardId, version: card.version };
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
  };
  return (
    <FormDialogBody
      title={E.title(choiceLabel)}
      description={card.choice === "REDUCE" ? E.description.REDUCE : E.description.MAKE_UP}
      submitLabel={E.confirm}
      canSubmit
      isPending={mutation.isPending}
      error={null}
      onSubmit={submit}
      onCancel={onClose}
    >
      {errors.refusal && <OrderRefusalAlert view={errors.refusal} />}
    </FormDialogBody>
  );
}
