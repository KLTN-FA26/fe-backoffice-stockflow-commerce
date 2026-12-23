"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { WORKSHOP_PERMISSIONS } from "@/constants";
import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { WORKSHOP_CHOICE_LABELS } from "@/constants/labels-workshop";
import { useCan } from "@/lib/auth";
import { useWorkshopDirectory, workshopWithWarehouse } from "@/lib/references/workshop-options";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { WorkshopsLoadFailed } from "@/components/shared/WorkshopsLoadFailed";

import { transferInput } from "../../input-schemas";
import { useTransferPlateSet } from "../../mutations";
import { plateSetName } from "../../selectors";
import { ChoiceField, TextAreaField } from "./fields";
import { showServerError } from "./server-errors";

import type { PlateSet, TransferBody, TransferValues } from "../../types";

const D = PLATE_SET_LABELS.dialog;

/** Chuyển khuôn sang xưởng khác, của bất kỳ kho nào: chỉ xưởng đang dùng, khác xưởng đang giữ (BE 409 WORKSHOP_INACTIVE). */
export function TransferDialog({ set, onClose }: { set: PlateSet; onClose: () => void }) {
  const transfer = useTransferPlateSet();
  const workshops = useWorkshopDirectory(useCan(WORKSHOP_PERMISSIONS.read));
  const [error, setError] = useState<string | null>(null);
  const form = useForm<TransferValues, unknown, TransferBody>({
    resolver: zodResolver(transferInput(set.holderWorkshopId)),
    mode: "onChange",
    defaultValues: { workshopId: "", note: "" },
  });
  const { errors, isValid } = form.formState;
  const options = workshops.active
    .filter((workshop) => workshop.id !== set.holderWorkshopId)
    .map((workshop) => ({ value: workshop.id, label: workshopWithWarehouse(workshop) }));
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
        {workshops.query.isError && !workshops.query.data ? (
          <WorkshopsLoadFailed onRetry={() => void workshops.query.refetch()} />
        ) : (
          <Controller
            control={form.control}
            name="workshopId"
            render={({ field }) => (
              <ChoiceField
                id="plate-transfer-workshop"
                label={D.transferTo}
                required
                error={errors.workshopId?.message}
                value={field.value}
                onChange={field.onChange}
                options={options}
                placeholder={
                  workshops.query.isLoading ? WORKSHOP_CHOICE_LABELS.loading : D.transferPick
                }
              />
            )}
          />
        )}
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
