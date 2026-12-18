"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { useProducerDirectory } from "@/lib/references/producer-options";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { transferInput } from "../../input-schemas";
import { useTransferPlateSet } from "../../mutations";
import { plateSetName } from "../../selectors";
import { ChoiceField, TextAreaField } from "./fields";
import { showServerError } from "./server-errors";

import type { PlateSet, TransferBody, TransferValues } from "../../types";

const D = PLATE_SET_LABELS.dialog;

/** Chuyển khuôn sang nhà in khác: chỉ nhà in đang dùng, khác nơi giữ hiện tại (BE 409 PRODUCER_INACTIVE). */
export function TransferDialog({ set, onClose }: { set: PlateSet; onClose: () => void }) {
  const transfer = useTransferPlateSet();
  const producers = useProducerDirectory();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<TransferValues, unknown, TransferBody>({
    resolver: zodResolver(transferInput(set.holderId)),
    mode: "onChange",
    defaultValues: { producerId: "", note: "" },
  });
  const { errors, isValid } = form.formState;
  const options = producers.active
    .filter((producer) => producer.id !== set.holderId)
    .map((producer) => ({ value: producer.id, label: producer.name }));
  const submit = form.handleSubmit((body) => {
    setError(null);
    transfer.mutate(
      { id: set.id, version: set.version, body },
      { onSuccess: onClose, onError: (e) => setError(showServerError(form, e)) },
    );
  });

  return (
    <FormDialog open onOpenChange={(open) => !open && !transfer.isPending && onClose()}>
      <FormDialogBody
        title={D.transferTitle}
        description={plateSetName(set)}
        submitLabel={PLATE_SET_LABELS.action.transfer}
        canSubmit={isValid}
        isPending={transfer.isPending}
        error={error}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        <Controller
          control={form.control}
          name="producerId"
          render={({ field }) => (
            <ChoiceField
              id="plate-transfer-producer"
              label={D.transferTo}
              required
              error={errors.producerId?.message}
              value={field.value}
              onChange={field.onChange}
              options={options}
              placeholder={D.transferPick}
            />
          )}
        />
        <TextAreaField
          id="plate-transfer-note"
          label={D.note}
          error={errors.note?.message}
          register={form.register("note")}
        />
      </FormDialogBody>
    </FormDialog>
  );
}
