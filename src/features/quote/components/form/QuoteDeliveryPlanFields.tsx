"use client";

import { Controller, useWatch } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { VnProvinceCombobox } from "@/components/backoffice/VnProvinceCombobox";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { NumberInput } from "@/components/shared/NumberInput";

import { DesiredDeliveryHint } from "./DesiredDeliveryHint";
import { QuoteDeliveryAddressField } from "./QuoteDeliveryAddressField";
import { QuoteOriginWarehouseField } from "./QuoteOriginWarehouseField";

import type { UseFormReturn } from "react-hook-form";
import type { OptionComboboxText } from "@/components/shared/OptionCombobox";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

const L = QUOTE_FORM_LABELS.deliveryPlan;
const PROVINCE_TEXT: OptionComboboxText = {
  ariaLabel: L.province,
  placeholder: L.provincePlaceholder,
  search: L.provinceSearch,
  loading: L.provinceLoading,
  empty: L.provinceEmpty,
  failed: L.provinceFailed,
  retry: L.provinceRetry,
};
const DIRTY = { shouldDirty: true, shouldValidate: true } as const;

/**
 * The delivery plan the shipping fee is priced for (HOP-DONG-API shipping-fee-2026-12-01 §1.2, §1.7):
 * - the delivery address (VC-7) and the warehouse the goods should leave from (VC-9);
 * - planned batches 1..20 (VC-10) — changing it splits every line evenly again (§1.2 default);
 * - while no address is chosen, the province alone — a draft may estimate by province ("ước lượng thử theo tỉnh").
 */
export function QuoteDeliveryPlanFields({
  form,
  quote,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote?: Quote;
}) {
  const { control, formState, setValue } = form;
  const { errors } = formState;
  const [code, name, customerId, addressId] = useWatch({
    control,
    name: ["deliveryProvinceCode", "deliveryProvinceName", "customerId", "deliveryAddressId"],
  });
  const provinceError =
    errors.deliveryProvinceName?.message ?? errors.deliveryProvinceCode?.message;
  const snapshot = quote?.deliveryAddress
    ? { address: quote.deliveryAddress, addressId: quote.deliveryAddressId }
    : null;
  return (
    <>
      <QuoteDeliveryAddressField form={form} customerId={customerId ?? ""} snapshot={snapshot} />
      <QuoteOriginWarehouseField form={form} savedName={quote?.originWarehouseName} />
      <FormField
        id="quote-batches"
        label={L.batches}
        required
        error={errors.plannedDeliveryBatches?.message}
      >
        <Controller
          control={control}
          name="plannedDeliveryBatches"
          render={({ field }) => (
            // Ô hẹp: đơn vị "đợt" nằm ngay trong ô, không trôi ra mép cột.
            <div className="w-32">
              <NumberInput
                name={field.name}
                ref={field.ref}
                value={field.value ?? ""}
                // §1.2: another batch count splits every line evenly again (useBatchSplitReset).
                onChange={(event) => field.onChange(event.target.value.slice(0, 2))}
                onBlur={field.onBlur}
                suffix={L.batchesUnit}
                className="w-full"
                {...fieldA11y("quote-batches", errors.plannedDeliveryBatches?.message)}
              />
            </div>
          )}
        />
        <DesiredDeliveryHint form={form} quote={quote} />
      </FormField>
      {!addressId && (
        <FormField
          id="quote-province"
          label={`${L.province} ${QUOTE_FORM_LABELS.optional}`}
          error={provinceError}
        >
          <VnProvinceCombobox
            openOnClick
            id="quote-province"
            text={PROVINCE_TEXT}
            value={{ code: code ?? "", name: name ?? "" }}
            onChange={(next) => {
              setValue("deliveryProvinceCode", next.code, DIRTY);
              setValue("deliveryProvinceName", next.name, DIRTY);
            }}
            lazy
            clearable
            hasError={Boolean(provinceError)}
            describedBy={provinceError ? "quote-province-error" : undefined}
          />
        </FormField>
      )}
    </>
  );
}
