"use client";

import { useWatch } from "react-hook-form";

import { UI_LABELS } from "@/constants";

import { LICENSE_CLASS_OPTIONS } from "@/features/driver/options";

import { fieldA11y, FORM_INPUT_CLASS, FormField } from "@/components/shared/FormField";
import { OptionCombobox } from "@/components/shared/OptionCombobox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import type { DriverForm } from "./DriverAccountFields";

const L = UI_LABELS.driver;
const F = L.field;

/** Hạng bằng, điện thoại, ghi chú — phần sửa được của hồ sơ (BE `DriverUpdateRequest`). */
export function DriverProfileFields({ form, autoFocus }: { form: DriverForm; autoFocus: boolean }) {
  const errors = form.formState.errors;
  const licenseClass = useWatch({ control: form.control, name: "licenseClass" });
  const picked = LICENSE_CLASS_OPTIONS.find((o) => o.value === licenseClass);
  return (
    <>
      <FormField
        id="driver-license"
        label={F.licenseClass}
        required
        error={errors.licenseClass?.message}
      >
        <OptionCombobox
          id="driver-license"
          openOnClick
          text={{
            ariaLabel: F.licenseClass,
            placeholder: L.form.licensePlaceholder,
            search: L.filter.licenseSearch,
            loading: L.filter.loading,
            empty: L.filter.empty,
            failed: L.loadFailedTitle,
            retry: UI_LABELS.common.retry,
          }}
          displayValue={picked ? `${picked.value} · ${picked.detail}` : ""}
          options={LICENSE_CLASS_OPTIONS}
          onSelect={(value) =>
            form.setValue("licenseClass", value, { shouldDirty: true, shouldValidate: true })
          }
          hasError={Boolean(errors.licenseClass)}
        />
      </FormField>
      <FormField
        id="driver-phone"
        label={F.phone}
        required
        hint={L.form.phoneHint}
        error={errors.phone?.message}
      >
        <Input
          {...fieldA11y("driver-phone", errors.phone?.message, true)}
          {...form.register("phone")}
          autoFocus={autoFocus}
          inputMode="tel"
          className={`${FORM_INPUT_CLASS} tabular-nums`}
        />
      </FormField>
      <FormField id="driver-note" label={F.note} error={errors.note?.message}>
        <Textarea
          {...fieldA11y("driver-note", errors.note?.message)}
          {...form.register("note")}
          rows={2}
          className={FORM_INPUT_CLASS.replace("h-9", "min-h-16")}
        />
      </FormField>
    </>
  );
}
