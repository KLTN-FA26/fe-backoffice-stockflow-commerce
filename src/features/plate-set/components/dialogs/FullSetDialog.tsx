"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { fullSetInput } from "../../input-schemas";
import { fullSetCausesOf } from "../../lifecycle";
import { useFullSetPlateSet } from "../../mutations";
import { PLATE_PAYER_LABELS } from "../../pending-shared";
import { costDigits, plateSetName } from "../../selectors";
import { ChoiceField, MoneyField, TextAreaField } from "./fields";
import { showServerError } from "./server-errors";

import type { FullSetBody, FullSetValues, PlateSet } from "../../types";

const D = PLATE_SET_LABELS.dialog;

/**
 * Làm đủ bộ cho bộ làm một phần khi bộ gốc không dùng được: người trả theo lý do bộ gốc ngưng (`base.fullSetCauses` —
 * một lý do thì cố định, hai thì điều phối chọn), chi phí gợi ý là lần làm bộ gốc.
 */
export function FullSetDialog({ set, onClose }: { set: PlateSet; onClose: () => void }) {
  const fullSet = useFullSetPlateSet();
  const [error, setError] = useState<string | null>(null);
  const causes = fullSetCausesOf(set);
  const form = useForm<FullSetValues, unknown, FullSetBody>({
    resolver: zodResolver(fullSetInput),
    mode: "onChange",
    defaultValues: {
      cause: causes.length === 1 ? causes[0] : undefined,
      cost: costDigits(set.remakeCostPrefill),
      note: "",
    },
  });
  const { errors, isValid } = form.formState;
  const submit = form.handleSubmit((body) => {
    setError(null);
    fullSet.mutate(
      { id: set.id, version: set.version, body },
      { onSuccess: onClose, onError: (e) => setError(showServerError(form, e)) },
    );
  });

  return (
    <FormDialog open onOpenChange={(open) => !open && !fullSet.isPending && onClose()}>
      <FormDialogBody
        title={D.fullSetTitle}
        description={plateSetName(set)}
        submitLabel={PLATE_SET_LABELS.action.fullSet}
        canSubmit={isValid}
        isPending={fullSet.isPending}
        error={error}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        <Controller
          control={form.control}
          name="cause"
          render={({ field }) => (
            <ChoiceField
              id="plate-full-set-cause"
              label={D.fullSetPayer}
              required
              error={errors.cause?.message}
              value={field.value}
              onChange={field.onChange}
              options={causes.map((value) => ({ value, label: PLATE_PAYER_LABELS[value] }))}
            />
          )}
        />
        <Controller
          control={form.control}
          name="cost"
          render={({ field }) => (
            <MoneyField
              id="plate-full-set-cost"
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
          id="plate-full-set-note"
          label={D.note}
          error={errors.note?.message}
          register={form.register("note")}
        />
      </FormDialogBody>
    </FormDialog>
  );
}
