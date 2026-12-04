"use client";

import { useFieldArray } from "react-hook-form";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";

import { fieldA11y, FORM_INPUT_CLASS, FormField } from "@/components/shared/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import type { EstimateInput } from "../distance-types";
import type { EstimateForm } from "../estimate-form-schema";
import type { UseFormReturn } from "react-hook-form";

interface EstimateBatchFieldsProps {
  form: UseFormReturn<EstimateForm, unknown, EstimateInput>;
  index: number;
}

export function EstimateBatchFields({ form, index }: EstimateBatchFieldsProps) {
  const lines = useFieldArray({ control: form.control, name: `batches.${index}.cartonLines` });
  const errors = form.formState.errors.batches?.[index];
  const volumeId = `estimate-${index}-volumeM3`;
  return (
    <fieldset className="space-y-(--space-sm)">
      <legend className="text-sm font-medium">{L.batchLabel(index + 1)}</legend>
      <FormField id={volumeId} label={L.volume} error={errors?.volumeM3?.message}>
        <Input
          className={FORM_INPUT_CLASS}
          {...fieldA11y(volumeId, errors?.volumeM3?.message)}
          {...form.register(`batches.${index}.volumeM3`)}
        />
      </FormField>
      {lines.fields.map((row, i) => (
        <div key={row.id} className="grid grid-cols-3 items-end gap-(--space-sm)">
          {(
            [
              ["sku", L.sku],
              ["cartons", L.cartons],
            ] as const
          ).map(([name, label]) => {
            const id = `estimate-${index}-${i}-${name}`;
            const error = errors?.cartonLines?.[i]?.[name]?.message;
            return (
              <FormField key={name} id={id} label={label} error={error}>
                <Input
                  className={FORM_INPUT_CLASS}
                  {...fieldA11y(id, error)}
                  {...form.register(`batches.${index}.cartonLines.${i}.${name}`)}
                />
              </FormField>
            );
          })}
          <Button type="button" variant="outline" size="sm" onClick={() => lines.remove(i)}>
            {L.removeSku}
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => lines.append({ sku: "", cartons: "" })}
      >
        {L.addSku}
      </Button>
      {(errors?.root?.message || errors?.message) && (
        <p role="alert" className="text-danger text-xs">
          {errors?.root?.message ?? errors?.message}
        </p>
      )}
    </fieldset>
  );
}
