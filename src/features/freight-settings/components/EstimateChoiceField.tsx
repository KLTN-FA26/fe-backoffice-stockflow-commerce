"use client";

import { Controller } from "react-hook-form";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";

import { FormField } from "@/components/shared/FormField";
import { OptionCombobox } from "@/components/shared/OptionCombobox";

import type { EstimateInput } from "../distance-types";
import type { EstimateForm } from "../estimate-form-schema";
import type { Control } from "react-hook-form";

interface EstimateChoiceFieldProps {
  control: Control<EstimateForm, unknown, EstimateInput>;
  name: "warehouseId" | "bandCode";
  label: string;
  options: { value: string; label: string }[];
  placeholder: string;
}

export function EstimateChoiceField({
  control,
  name,
  label,
  options,
  placeholder,
}: EstimateChoiceFieldProps) {
  return (
    <Controller
      control={control}
      name={name}
      // "Chọn kho hoặc mốc" sits on warehouseId: choosing or clearing a band re-checks it.
      rules={name === "bandCode" ? { deps: ["warehouseId"] } : undefined}
      render={({ field, fieldState }) => (
        <FormField id={`estimate-${name}`} label={label} error={fieldState.error?.message}>
          <OptionCombobox
            id={`estimate-${name}`}
            displayValue={options.find((o) => o.value === field.value)?.label ?? placeholder}
            options={options}
            onSelect={field.onChange}
            onClear={() => field.onChange("")}
            hasError={!!fieldState.error}
            describedBy={fieldState.error ? `estimate-${name}-error` : undefined}
            text={{
              ariaLabel: label,
              placeholder,
              search: label,
              loading: L.loading,
              empty: L.empty,
              failed: L.empty,
              retry: L.retry,
            }}
          />
        </FormField>
      )}
    />
  );
}
