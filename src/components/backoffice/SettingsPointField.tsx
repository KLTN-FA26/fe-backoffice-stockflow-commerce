"use client";

import { useRef, useState } from "react";

import { PRICING_MESSAGES as M } from "@/constants/labels-pricing-settings";

import {
  fetchAddressPlace,
  geoOfPlace,
  useAddressSuggestions,
} from "@/lib/references/address-suggestions";

import { AddressAutocomplete } from "@/components/shared/AddressAutocomplete";
import { FormField } from "@/components/shared/FormField";

import type { AddressGeo } from "@/lib/references/address-suggestions";

/** Invalidates the point whenever its text changes; late place responses never restore an obsolete point. */
interface SettingsPointFieldProps {
  id: string;
  label: string;
  value: string;
  located: boolean;
  onChange: (text: string) => void;
  onPoint: (point: AddressGeo | null) => void;
  error?: string;
}

export function SettingsPointField({
  id,
  label,
  value,
  located,
  onChange,
  onPoint,
  error,
}: SettingsPointFieldProps) {
  const [typing, setTyping] = useState(false);
  const [failed, setFailed] = useState(false);
  const generation = useRef(0);
  const suggestions = useAddressSuggestions(value, typing);
  return (
    <FormField id={id} label={label} error={error ?? (failed ? M.point : undefined)}>
      <AddressAutocomplete
        id={id}
        value={value}
        located={located}
        ariaLabel={label}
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
    </FormField>
  );
}
