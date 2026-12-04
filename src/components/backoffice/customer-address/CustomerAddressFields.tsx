"use client";

import { useRef, useState } from "react";
import { Controller, useWatch } from "react-hook-form";

import { ADDRESS_PIN_LABELS, ADDRESS_PIN_SOURCE } from "@/constants";
import { CUSTOMER_ADDRESS_DIALOG_LABELS as L } from "@/constants/labels-customer-address";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { CUSTOMER_ADDRESS_LIMITS } from "@/constants/numbers";
import { useAddressSuggestions } from "@/lib/references/address-suggestions";
import { roundCoordinate } from "@/lib/references/customer-address-form";
import { useGoongMapKey } from "@/providers/goong-map-key";
import { VnDivisionFields } from "@/components/backoffice/VnDivisionFields";
import { AddressAutocomplete } from "@/components/shared/AddressAutocomplete";
import { AddressMap } from "@/components/shared/AddressMap";
import { FORM_INPUT_CLASS, FormField, fieldA11y } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

import { usePickedPlace } from "./usePickedPlace";

import type { UseFormReturn } from "react-hook-form";
import type {
  CustomerAddressFormOutput,
  CustomerAddressFormValues,
} from "@/lib/references/customer-address-form";
import type { VnDivisionFieldsText } from "@/components/backoffice/VnDivisionFields";
import type { MapPoint } from "@/components/shared/AddressMap";

type Form = UseFormReturn<CustomerAddressFormValues, unknown, CustomerAddressFormOutput>;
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
const POINT = { shouldDirty: true, shouldValidate: true } as const;

/**
 * The fields of a SHIPPING address (VC-7; 18 BR-13): recipient, phone, street with Goong suggestions (the shared
 * `AddressAutocomplete`; `address-suggestions:READ` is checked inside the hook) and the shared `AddressMap` under it —
 * a picked suggestion flies there with its pin (`GOONG`); clicking the map or dragging the pin sets the point by hand
 * (`PIN`), the point the distance fee is priced from. Typing the street again drops the point. Province and ward on the
 * shared `VnDivisionFields` (a picked suggestion fills them, `usePickedPlace`). No map key → no map, suggestions still work.
 */
export function CustomerAddressFields({ form }: { form: Form }) {
  const { control, formState, register, setValue } = form;
  const { errors } = formState;
  const [provinceCode, provinceName, wardCode, wardName, line1, latitude, longitude] = useWatch({
    control,
    name: [
      "provinceCode",
      "provinceName",
      "wardCode",
      "wardName",
      "line1",
      "latitude",
      "longitude",
    ],
  });
  const [typing, setTyping] = useState(false);
  const suggestions = useAddressSuggestions(line1 ?? "", typing);
  const { setProvince, setWard, pickPlace } = usePickedPlace(form);
  const mapKey = useGoongMapKey();
  // Bumped by every edit, pick and pin: a place answering after any of them belongs to an older text.
  const change = useRef(0);
  const setPoint = (point: MapPoint | null) => {
    setValue("latitude", point ? roundCoordinate(point.latitude) : null, POINT);
    setValue("longitude", point ? roundCoordinate(point.longitude) : null, POINT);
    setValue("geoSource", point ? ADDRESS_PIN_SOURCE : null, POINT);
  };
  const pointError = errors.latitude?.message ?? errors.longitude?.message;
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
  const located = latitude != null && longitude != null;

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
              located={located}
              suggestions={suggestions.data ?? []}
              onChange={(next) => {
                change.current += 1;
                setTyping(true);
                field.onChange(next);
                setPoint(null);
              }}
              onPick={(picked) => {
                const mine = ++change.current;
                setTyping(false);
                field.onChange(picked.description);
                setPoint(null);
                void pickPlace(picked.placeId, picked.description, () => mine === change.current);
              }}
            />
          )}
        />
      </FormField>
      {mapKey && (
        <div className="flex flex-col gap-1 sm:col-span-2">
          <AddressMap
            point={latitude != null && longitude != null ? { latitude, longitude } : null}
            apiKey={mapKey}
            onPin={(point) => {
              change.current += 1;
              setPoint(point);
            }}
          />
          {pointError ? (
            <p role="alert" className="text-danger text-xs">
              {pointError}
            </p>
          ) : (
            <p className="text-ink-tertiary text-xs">{ADDRESS_PIN_LABELS.mapHint}</p>
          )}
        </div>
      )}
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
