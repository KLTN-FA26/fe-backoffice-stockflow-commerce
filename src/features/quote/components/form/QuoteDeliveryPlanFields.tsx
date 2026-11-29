"use client";

import { Controller, useWatch } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { NumberInput } from "@/components/shared/NumberInput";

import { ProvinceCombobox } from "./ProvinceCombobox";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

const L = QUOTE_FORM_LABELS.deliveryPlan;
const DIRTY = { shouldDirty: true, shouldValidate: true } as const;

/**
 * QF (HOP-DONG-API-2 §C1, E-BO1): planned delivery batches (1–20) and the delivery province — the plan the quote's
 * shipping fee is priced for. Both optional and for reference: the contract is later offered that many batch rows
 * (QUYET-DINH C1) and the conversion warns when the order's address lies in another province.
 */
export function QuoteDeliveryPlanFields({ form }: { form: UseFormReturn<QuoteFormValues> }) {
  const { control, formState, setValue } = form;
  const { errors } = formState;
  const [code, name] = useWatch({
    control,
    name: ["deliveryProvinceCode", "deliveryProvinceName"],
  });
  const provinceError =
    errors.deliveryProvinceName?.message ?? errors.deliveryProvinceCode?.message;
  return (
    <>
      <FormField
        id="quote-batches"
        label={`${L.batches} ${QUOTE_FORM_LABELS.optional}`}
        error={errors.plannedDeliveryBatches?.message}
        hint={L.batchesHint}
      >
        <Controller
          control={control}
          name="plannedDeliveryBatches"
          render={({ field }) => (
            <NumberInput
              name={field.name}
              ref={field.ref}
              value={field.value ?? ""}
              onChange={(event) => field.onChange(event.target.value.slice(0, 2))}
              onBlur={field.onBlur}
              suffix={L.batchesUnit}
              className="w-32"
              {...fieldA11y("quote-batches", errors.plannedDeliveryBatches?.message, true)}
            />
          )}
        />
      </FormField>
      <FormField
        id="quote-province"
        label={`${L.province} ${QUOTE_FORM_LABELS.optional}`}
        error={provinceError}
      >
        <ProvinceCombobox
          id="quote-province"
          value={{ code: code ?? "", name: name ?? "" }}
          onChange={(next) => {
            setValue("deliveryProvinceCode", next.code, DIRTY);
            setValue("deliveryProvinceName", next.name, DIRTY);
          }}
          error={provinceError}
          describedBy={provinceError ? "quote-province-error" : undefined}
        />
      </FormField>
    </>
  );
}
