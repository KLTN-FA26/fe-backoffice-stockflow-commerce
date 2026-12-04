"use client";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";

import { fieldA11y, FORM_INPUT_CLASS, FormField } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

import type { PolicyForm, PolicyInput } from "../distance-types";
import type { UseFormReturn } from "react-hook-form";

interface PolicyBandFieldsProps {
  form: UseFormReturn<PolicyForm, unknown, PolicyInput>;
  index: number;
}

export function PolicyBandFields({ form, index }: PolicyBandFieldsProps) {
  const field = (
    name: "code" | "toKm" | "dropFee" | "pricePerM3" | "pricePerExtraKm",
    label: string,
  ) => {
    const id = `band-${index}-${name}`;
    const error = form.formState.errors.bands?.[index]?.[name]?.message;
    return (
      <FormField id={id} label={label} error={error} key={id}>
        <Input
          className={FORM_INPUT_CLASS}
          {...fieldA11y(id, error)}
          {...form.register(`bands.${index}.${name}`)}
        />
      </FormField>
    );
  };
  return (
    <div className="grid grid-cols-5 gap-(--space-sm)">
      {field("code", L.code)}
      {field("toKm", L.toKm)}
      {field("dropFee", L.dropFee)}
      {field("pricePerM3", L.pricePerM3)}
      {field("pricePerExtraKm", L.extraKm)}
    </div>
  );
}
