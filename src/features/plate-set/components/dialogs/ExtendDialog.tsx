"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { todayIso } from "@/lib/date-range";
import { addDaysIso } from "@/lib/format/date-input";

import { DatePicker } from "@/components/shared/DatePicker";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField, fieldA11y } from "@/components/shared/FormField";

import { extensionInput } from "../../input-schemas";
import { useExtendPlateSet } from "../../mutations";
import { plateSetName } from "../../selectors";
import { NumberField, TextAreaField } from "./fields";
import { showServerError } from "./server-errors";

import type { ExtensionBody, ExtensionValues, PlateSet } from "../../types";

const D = PLATE_SET_LABELS.dialog;

/** Gia hạn ("Vẫn dùng được"): giữ đến ngày sau hôm nay và / hoặc in thêm N cái; lý do bắt buộc. */
export function ExtendDialog({ set, onClose }: { set: PlateSet; onClose: () => void }) {
  const extend = useExtendPlateSet();
  const [error, setError] = useState<string | null>(null);
  const [today] = useState(todayIso);
  const form = useForm<ExtensionValues, unknown, ExtensionBody>({
    resolver: zodResolver(extensionInput(today)),
    mode: "onChange",
    defaultValues: { until: "", units: "", note: "" },
  });
  const { errors, isValid } = form.formState;
  const submit = form.handleSubmit((body) => {
    setError(null);
    extend.mutate(
      { id: set.id, version: set.version, body },
      { onSuccess: onClose, onError: (e) => setError(showServerError(form, e)) },
    );
  });

  return (
    <FormDialog open onOpenChange={(open) => !open && !extend.isPending && onClose()}>
      <FormDialogBody
        title={D.extendTitle}
        description={plateSetName(set)}
        submitLabel={D.save}
        canSubmit={isValid}
        isPending={extend.isPending}
        error={error}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        <FormField id="plate-extend-until" label={D.extendUntil} error={errors.until?.message}>
          <Controller
            control={form.control}
            name="until"
            render={({ field }) => (
              <DatePicker
                {...fieldA11y("plate-extend-until", errors.until?.message)}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                min={addDaysIso(today, 1)}
                clearable
                quickKind="future"
              />
            )}
          />
        </FormField>
        <NumberField
          id="plate-extend-units"
          label={D.extendUnits}
          error={errors.units?.message}
          register={form.register("units", { deps: ["until"] })}
        />
        <TextAreaField
          id="plate-extend-note"
          label={D.reason}
          required
          error={errors.note?.message}
          register={form.register("note")}
        />
      </FormDialogBody>
    </FormDialog>
  );
}
