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
  map,
}: SettingsPointFieldProps) {
  const [typing, setTyping] = useState(false);
  const [failed, setFailed] = useState(false);
  const generation = useRef(0);
  const suggestions = useAddressSuggestions(value, typing);
  const mapKey = useGoongMapKey();
  return (
    <FormField id={id} label={label} error={error ?? (failed ? M.point : undefined)}>
      <div className="flex flex-col gap-2">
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
    </FormField>
  );
}
