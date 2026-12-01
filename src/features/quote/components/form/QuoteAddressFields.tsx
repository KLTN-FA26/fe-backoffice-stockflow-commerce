"use client";

import { useState } from "react";
import { Controller, useWatch } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { CUSTOMER_ADDRESS_LIMITS } from "@/constants/numbers";
import { useAddressSuggestions } from "@/lib/references/address-suggestions";
import { VnDivisionFields } from "@/components/backoffice/VnDivisionFields";
import { AddressAutocomplete } from "@/components/shared/AddressAutocomplete";
import { FORM_INPUT_CLASS, FormField, fieldA11y } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

import { usePickedPlace } from "./usePickedPlace";

import type { UseFormReturn } from "react-hook-form";
import type { VnDivisionFieldsText } from "@/components/backoffice/VnDivisionFields";
import type { QuoteAddressFormOutput, QuoteAddressFormValues } from "@/features/quote/types";

const L = QUOTE_FORM_LABELS.addressDialog;
type Form = UseFormReturn<QuoteAddressFormValues, unknown, QuoteAddressFormOutput>;
type TextField = "recipientName" | "phone" | "line2";

const DIVISION_TEXT: VnDivisionFieldsText = {
  province: { label: L.province, placeholder: L.provincePlaceholder, search: L.provinceSearch },
  ward: {
    label: L.ward,
    placeholder: L.wardPlaceholder,
    needsProvince: L.wardNeedsProvince,
    search: L.wardSearch,
  },
  loading: L.loading,
  empty: L.empty,
  failed: L.failed,
  retry: L.retry,
};

/**
 * The fields of a new delivery address (VC-7; 18 BR-13 for the suggestions): recipient, phone, street with Goong
 * suggestions (the shared `AddressAutocomplete`; `address-suggestions:READ` is checked inside the hook), building / note,
 * province and ward on the shared `VnDivisionFields` (a picked suggestion fills them and its point, `usePickedPlace`);
 * typing the street again drops the point.
 */
export function QuoteAddressFields({ form }: { form: Form }) {
  const { control, formState, register, setValue } = form;
  const { errors } = formState;
  const [provinceCode, provinceName, wardCode, wardName, line1, latitude] = useWatch({
    control,
    name: ["provinceCode", "provinceName", "wardCode", "wardName", "line1", "latitude"],
  });
  const [typing, setTyping] = useState(false);
  const suggestions = useAddressSuggestions(line1 ?? "", typing);
  const { setProvince, setWard, pickPlace } = usePickedPlace(form);
  const text = (id: string, label: string, field: TextField) => (
    <FormField id={id} label={label} required={field !== "line2"} error={errors[field]?.message}>
      <Input
        {...register(field)}
        {...fieldA11y(id, errors[field]?.message)}
        className={FORM_INPUT_CLASS}
      />
    </FormField>
  );
  const provinceError = errors.provinceName?.message ?? errors.provinceCode?.message;
  const wardError = errors.wardName?.message ?? errors.wardCode?.message;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {text("address-recipient", L.recipient, "recipientName")}
      {text("address-phone", L.phone, "phone")}
      <FormField
        id="address-line1"
        label={L.line1}
        required
        error={errors.line1?.message}
        className="sm:col-span-2"
      >
        <Controller
          control={control}
          name="line1"
          render={({ field }) => (
            <AddressAutocomplete
              id="address-line1"
              ariaLabel={L.line1}
              value={field.value}
              placeholder={L.line1Placeholder}
              maxLength={CUSTOMER_ADDRESS_LIMITS.lineMax}
              hasError={!!errors.line1}
              describedBy={errors.line1 ? "address-line1-error" : undefined}
              located={latitude != null}
              suggestions={suggestions.data ?? []}
              onChange={(next) => {
                setTyping(true);
                field.onChange(next);
                setValue("latitude", null);
                setValue("longitude", null);
              }}
              onPick={(picked) => {
                setTyping(false);
                field.onChange(picked.description);
                void pickPlace(picked.placeId, picked.description);
              }}
            />
          )}
        />
      </FormField>
      <div className="sm:col-span-2">
        {text("address-line2", `${L.line2} ${QUOTE_FORM_LABELS.optional}`, "line2")}
      </div>
      <VnDivisionFields
        ids={{ province: "address-province", ward: "address-ward" }}
        text={DIVISION_TEXT}
        province={{ code: provinceCode ?? "", name: provinceName ?? "" }}
        ward={{ code: wardCode ?? "", name: wardName ?? "" }}
        errors={{ province: provinceError, ward: wardError }}
        onProvinceChange={setProvince}
        onWardChange={setWard}
        clearable
        className="sm:col-span-2"
      />
    </div>
  );
}
