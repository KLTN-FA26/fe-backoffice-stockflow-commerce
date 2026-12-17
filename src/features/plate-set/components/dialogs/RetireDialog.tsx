"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { PLATE_RETIRED_KIND_LABELS } from "@/constants/labels-quote-costing";
import { PLATE_RETIREMENT_KINDS } from "@/constants/quote-costing";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { retirementInput } from "../../input-schemas";
import { useRetirePlateSet } from "../../mutations";
import { plateSetName } from "../../selectors";
import { ChoiceField, TextAreaField } from "./fields";
import { showServerError } from "./server-errors";

import type { PlateSet, RetirementBody, RetirementValues } from "../../types";

const D = PLATE_SET_LABELS.dialog;
const KIND_OPTIONS = PLATE_RETIREMENT_KINDS.map((value) => ({
  value,
  label: PLATE_RETIRED_KIND_LABELS[value],
}));

/** Ngưng dùng bộ khuôn: mòn / nhà in làm hỏng hoặc mất / lý do khác, kèm lý do. */
export function RetireDialog({ set, onClose }: { set: PlateSet; onClose: () => void }) {
  const retire = useRetirePlateSet();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<RetirementValues, unknown, RetirementBody>({
    resolver: zodResolver(retirementInput),
    mode: "onChange",
    defaultValues: { reason: "" },
  });
  const { errors, isValid } = form.formState;
  const submit = form.handleSubmit((body) => {
    setError(null);
    retire.mutate(
      { id: set.id, version: set.version, body },
      { onSuccess: onClose, onError: (e) => setError(showServerError(form, e)) },
    );
  });

  return (
    <FormDialog open onOpenChange={(open) => !open && !retire.isPending && onClose()}>
      <FormDialogBody
        title={D.retireTitle}
        description={plateSetName(set)}
        submitLabel={PLATE_SET_LABELS.action.retire}
        canSubmit={isValid}
        isPending={retire.isPending}
        error={error}
        danger
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        <Controller
          control={form.control}
          name="kind"
          render={({ field }) => (
            <ChoiceField
              id="plate-retire-kind"
              label={D.retireKind}
              required
              error={errors.kind?.message}
              value={field.value}
              onChange={field.onChange}
              options={KIND_OPTIONS}
            />
          )}
        />
        <TextAreaField
          id="plate-retire-reason"
          label={D.reason}
          required
          error={errors.reason?.message}
          register={form.register("reason")}
        />
      </FormDialogBody>
    </FormDialog>
  );
}
