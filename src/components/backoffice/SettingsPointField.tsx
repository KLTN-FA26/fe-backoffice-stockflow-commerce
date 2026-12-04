"use client";

import { useRef, useState } from "react";

import { ADDRESS_PIN_SOURCE } from "@/constants";
import { PRICING_MESSAGES as M } from "@/constants/labels-pricing-settings";

import {
  fetchAddressPlace,
  geoOfPlace,
  useAddressSuggestions,
} from "@/lib/references/address-suggestions";

import { useGoongMapKey } from "@/providers/goong-map-key";

import { AddressAutocomplete } from "@/components/shared/AddressAutocomplete";
import { AddressMap } from "@/components/shared/AddressMap";
import { FormField } from "@/components/shared/FormField";

import type { ComponentType, ReactNode } from "react";
import type { AddressPoint } from "@/lib/references/address-suggestions";
import type { MapPoint } from "@/components/shared/AddressMap";

/** Invalidates the point whenever its text changes; late place responses never restore an obsolete point. */
interface SettingsPointFieldProps {
  id: string;
  label: string;
  value: string;
  located: boolean;
  onChange: (text: string) => void;
  onPoint: (point: AddressPoint | null) => void;
  error?: string;
  required?: boolean;
  /** Ghi chú ngắn ngay dưới ô (vd "Đặt một lần, không sửa"). */
  hint?: string;
  /** Khung nhãn + lỗi của form đang dùng (vd form kho có nhãn nhỏ riêng); mặc định `FormField` dùng chung. */
  Field?: ComponentType<{
    id: string;
    label: string;
    required?: boolean;
    error?: string;
    children: ReactNode;
  }>;
  /** Có thì hiện bản đồ có ghim kéo được (nguồn `PIN`); bản đồ tự ẩn khi không có key. */
  map?: { point: MapPoint | null };
}

export function SettingsPointField({
  id,
  label,
  value,
  located,
  onChange,
  onPoint,
  error,
  required,
  hint,
  Field,
  map,
}: SettingsPointFieldProps) {
  const [typing, setTyping] = useState(false);
  const [failed, setFailed] = useState(false);
  const generation = useRef(0);
  const suggestions = useAddressSuggestions(value, typing);
  const mapKey = useGoongMapKey();
  const shownError = error ?? (failed ? M.point : undefined);
  const body = (
    <div className="flex flex-col gap-2">
      <AddressAutocomplete
        id={id}
        value={value}
        located={located}
        ariaLabel={label}
        hasError={shownError !== undefined}
        describedBy={
          [shownError ? `${id}-error` : null, hint ? `${id}-hint` : null]
            .filter(Boolean)
            .join(" ") || undefined
        }
        suggestions={suggestions.data ?? []}
        onChange={(text) => {
          generation.current++;
          setTyping(true);
          setFailed(false);
          onChange(text);
          onPoint(null);
        }}
        onPick={(suggestion) => {
          const request = ++generation.current;
          setTyping(false);
          onChange(suggestion.description);
          onPoint(null);
          void fetchAddressPlace(suggestion.placeId).then((point) => {
            if (request !== generation.current) return;
            setFailed(!point);
            onPoint(point ? geoOfPlace(point) : null);
          });
        }}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-ink-tertiary text-xs">
          {hint}
        </p>
      )}
      {map && (
        <AddressMap
          point={map.point}
          apiKey={mapKey}
          onPin={(p) => {
            // A late place response must not overwrite the pin the user just placed.
            generation.current++;
            setFailed(false);
            onPoint({ ...p, geoSource: ADDRESS_PIN_SOURCE });
          }}
        />
      )}
    </div>
  );
  if (Field)
    return (
      <Field id={id} label={label} required={required} error={shownError}>
        {body}
      </Field>
    );
  return (
    <FormField id={id} label={label} required={required} error={shownError}>
      {body}
    </FormField>
  );
}
