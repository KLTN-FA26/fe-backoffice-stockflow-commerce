"use client";

import { useState } from "react";
import { ListChecks, PlayCircle } from "lucide-react";

import { SHORTFALL_LABELS } from "@/constants";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import {
  EXECUTION_FIELD_ERRORS,
  SHORTFALL_STALE_CODES,
  shortfallErrorView,
} from "../../shortfall-card-errors";
import { shortfallExecutionRequest } from "../../shortfall-card-lifecycle";
import { useExecuteShortfallCard } from "../../shortfall-card-queries";
import { buildShortfallChoiceSchema } from "../../shortfall-card-schemas";
import { OrderRefusalAlert } from "../OrderRefusalAlert";
import { useOrderActionErrors } from "../useOrderActionErrors";
import { usePendingSafeDialog } from "../usePendingSafeDialog";

import { ShortfallChoiceField } from "./ShortfallChoiceField";

import type { ShortfallCard, ShortfallChoice } from "../../shortfall-card-schemas";

const E = SHORTFALL_LABELS.execute;

type Target = Pick<
  ShortfallCard,
  "orderId" | "cardId" | "version" | "status" | "choice" | "options" | "missingCartons"
>;

/**
 * Lệnh duy nhất của Sale trên thẻ giao thiếu (docs 17 §4.16 bước 72–73; GT-43, hợp đồng API P8 §L1):
 * - thẻ `SENT` → "Chọn hướng xử lý": chọn một hướng `available` của thẻ rồi "Thực hiện" — ghi hướng và thực hiện trong
 *   một lần (`{ version, choice, targetBatchId? }`);
 * - thẻ `ANSWERED` (bớt chọn sẵn: trong ngưỡng / quá hạn) → "Thực hiện" như đã chọn (`{ version }`). Hỏi xác nhận vì
 *   đã thực hiện là cuối cùng (không đổi hướng, không huỷ bớt). UI-only — Backend phải re-check.
 */
export function ShortfallExecuteAction({
  card,
  choiceLabel,
}: {
  card: Target;
  /** Nhãn hướng đã có (thẻ ANSWERED); null trên thẻ SENT. */
  choiceLabel: string | null;
}) {
  const mutation = useExecuteShortfallCard();
  const dialog = usePendingSafeDialog(mutation.isPending);
  const choosing = card.status === "SENT";
  const Icon = choosing ? ListChecks : PlayCircle;
  return (
    <>
      <Button type="button" size="sm" onClick={dialog.show}>
        <Icon className="size-3.5" aria-hidden="true" /> {choosing ? E.chooseButton : E.button}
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
  choiceLabel: string | null;
  mutation: ReturnType<typeof useExecuteShortfallCard>;
  onClose: () => void;
}) {
  const choosing = card.status === "SENT";
  const [choice, setChoice] = useState<ShortfallChoice | null>(null);
  const [choiceError, setChoiceError] = useState<string | null>(null);
  const errors = useOrderActionErrors(shortfallErrorView, SHORTFALL_STALE_CODES, onClose, {
    map: EXECUTION_FIELD_ERRORS,
    setError: (_field, message) => setChoiceError(message),
  });
  const submit = () => {
    if (choosing) {
      const parsed = buildShortfallChoiceSchema(card.options).safeParse({ choice });
      if (!parsed.success) {
        setChoiceError(parsed.error.issues[0]?.message ?? E.choiceRequired);
        return;
      }
    }
    if (!errors.beginSubmit()) return;
    errors.clearRefusal();
    const variables = {
      orderId: card.orderId,
      cardId: card.cardId,
      ...shortfallExecutionRequest(card, choosing ? choice : null),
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
  };
  const description = choosing
    ? E.chooseDescription
    : card.choice === "REDUCE"
      ? E.description.REDUCE
      : E.description.MAKE_UP;
  return (
    <FormDialogBody
      title={choosing ? E.chooseTitle(card.missingCartons) : E.title(choiceLabel ?? "")}
      description={description}
      submitLabel={E.confirm}
      canSubmit={!choosing || choice !== null}
      isPending={mutation.isPending}
      error={null}
      onSubmit={submit}
      onCancel={onClose}
    >
      {choosing && (
        <ShortfallChoiceField
          options={card.options}
          value={choice}
          onChange={(next) => {
            setChoice(next);
            setChoiceError(null);
          }}
          error={choiceError}
          disabled={mutation.isPending}
        />
      )}
      <Notice tone="warning">
        <p className="font-medium">{E.final}</p>
        {choosing && <p className="mt-1">{E.agreeFirst}</p>}
      </Notice>
      {errors.refusal && <OrderRefusalAlert view={errors.refusal} />}
    </FormDialogBody>
  );
}
