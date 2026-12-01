"use client";

import { useState } from "react";
import { Controller, useWatch } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { useAddressSuggestions } from "@/lib/references/address-suggestions";
import { AddressAutocomplete } from "@/components/shared/AddressAutocomplete";
import { FORM_INPUT_CLASS, FormField, fieldA11y } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

import { OptionCombobox } from "./OptionCombobox";
import { ProvinceCombobox } from "./ProvinceCombobox";
import { useAddressDivisions } from "./useAddressDivisions";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteAddressFormOutput, QuoteAddressFormValues } from "@/features/quote/types";

const L = QUOTE_FORM_LABELS.addressDialog;
type Form = UseFormReturn<QuoteAddressFormValues, unknown, QuoteAddressFormOutput>;
type TextField = "recipientName" | "phone" | "line2";

const divisionText = (label: string, placeholder: string, search: string) => ({
  ariaLabel: label,
  placeholder,
  search,
  loading: L.loading,
  empty: L.empty,
  failed: L.failed,
  retry: L.retry,
});
/**
 * The fields of a new delivery address (VC-7; 18 BR-13 for the suggestions): recipient, phone, street with Goong
 * suggestions (the shared `AddressAutocomplete`; `address-suggestions:READ` is checked inside the hook), building / note,
 * province and ward from the shared VN divisions list (`useAddressDivisions`: a picked suggestion fills them and its
 * point); typing the street again drops the point.
 */
export function QuoteAddressFields({ form }: { form: Form }) {
  const { control, formState, register, setValue } = form;
  const { errors } = formState;
  const [provinceCode, provinceName, wardName, line1, latitude] = useWatch({
    control,
    name: ["provinceCode", "provinceName", "wardName", "line1", "latitude"],
  });
  const [typing, setTyping] = useState(false);
  const suggestions = useAddressSuggestions(line1 ?? "", typing);
  const { wards, wardOptions, setProvince, setWard, pickPlace } = useAddressDivisions(
    form,
    provinceCode,
  );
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
              maxLength={255}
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
      <FormField id="address-province" label={L.province} required error={provinceError}>
        <ProvinceCombobox
          id="address-province"
          value={{ code: provinceCode ?? "", name: provinceName ?? "" }}
          onChange={(next) => setProvince(next.code, next.name)}
          error={provinceError}
          describedBy={provinceError ? "address-province-error" : undefined}
          text={divisionText(L.province, L.provincePlaceholder, L.provinceSearch)}
        />
      </FormField>
      <FormField id="address-ward" label={L.ward} required error={wardError}>
        <OptionCombobox
          id="address-ward"
          text={divisionText(
            L.ward,
            provinceCode ? L.wardPlaceholder : L.wardNeedsProvince,
            L.wardSearch,
          )}
          displayValue={wardName ?? ""}
          options={wardOptions}
          loading={wards.isPending}
          failed={wards.isError}
          onRetry={() => void wards.refetch()}
          onSelect={(code) => setWard(code)}
          onClear={() => setWard("", "")}
          disabled={!provinceCode}
          hasError={!!wardError}
          describedBy={wardError ? "address-ward-error" : undefined}
        />
      </FormField>
    </div>
  );
}
