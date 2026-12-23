"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { costInput } from "../../input-schemas";
import { useCorrectPlateSetCost } from "../../mutations";
import { costDigits, plateSetName } from "../../selectors";
import { MoneyField, TextAreaField } from "./fields";
import { showServerError } from "./server-errors";

import type { CostBody, CostValues, PlateSet } from "../../types";

const D = PLATE_SET_LABELS.dialog;

/** Sale Manager sửa chi phí một bộ khuôn (chưa làm, làm mỗi lần in, hoặc chưa có chi phí): khác hiện tại, kèm lý do. */
export function CostDialog({ set, onClose }: { set: PlateSet; onClose: () => void }) {
  const correct = useCorrectPlateSetCost();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<CostValues, unknown, CostBody>({
    resolver: zodResolver(costInput(set.cost)),
    mode: "onChange",
    defaultValues: { cost: costDigits(set.cost), reason: "" },
  });
  const { errors, isValid } = form.formState;
  const submit = form.handleSubmit((body) => {
    setError(null);
    correct.mutate(
      { id: set.id, version: set.version, body },
      { onSuccess: onClose, onError: (e) => setError(showServerError(form, e)) },
    );
  });

  return (
    <FormDialog open onOpenChange={(open) => !open && !correct.isPending && onClose()}>
      <FormDialogBody
        title={D.costTitle}
        description={plateSetName(set)}
        submitLabel={D.save}
        canSubmit={isValid}
        isPending={correct.isPending}
        error={error}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        <Controller
          control={form.control}
          name="cost"
          render={({ field }) => (
            <MoneyField
              id="plate-cost-cost"
              label={D.cost}
              required
              error={errors.cost?.message}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
            />
          )}
        />
        <TextAreaField
          id="plate-cost-reason"
          label={D.reason}
          required
          error={errors.reason?.message}
          register={form.register("reason")}
        />
      </FormDialogBody>
    </FormDialog>
  );
}
