"use client";

import { useState } from "react";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { useVnProvinces } from "@/lib/references/vn-divisions";

import { OptionCombobox } from "./OptionCombobox";

import type { OptionComboboxText } from "./OptionCombobox";

const L = QUOTE_FORM_LABELS.deliveryPlan;
const TEXT: OptionComboboxText = {
  ariaLabel: L.province,
  placeholder: L.provincePlaceholder,
  search: L.provinceSearch,
  loading: L.provinceLoading,
  empty: L.provinceEmpty,
  failed: L.provinceFailed,
  retry: L.provinceRetry,
};

/** The province as the quote stores it: the list's numeric code as a string (as order addresses carry it) and its name. */
export interface ProvinceValue {
  code: string;
  name: string;
}

/**
 * A VN province (QF, HOP-DONG-API-2 §C1; the address dialog of VC-7) on `OptionCombobox` + the shared VN divisions list
 * (`lib/references/vn-divisions`, the BE keeps no province list). Picking sets code and name together and ✕ clears both,
 * so the form never holds one without the other. The list is fetched only once the user opens the box: the current value
 * shows from the stored name, and a form that never touches the field calls no third-party API.
 */
export function ProvinceCombobox({
  id,
  value,
  onChange,
  error,
  describedBy,
  text = TEXT,
}: {
  id: string;
  value: ProvinceValue;
  onChange: (next: ProvinceValue) => void;
  error?: string;
  describedBy?: string;
  text?: OptionComboboxText;
}) {
  const [requested, setRequested] = useState(false);
  const provinces = useVnProvinces(requested);
  const options = (provinces.data ?? []).map((province) => ({
    value: String(province.code),
    label: province.name,
    keywords: [province.codename.replaceAll("_", " ")],
  }));
  return (
    <OptionCombobox
      id={id}
      text={text}
      displayValue={value.name}
      options={options}
      loading={provinces.isPending}
      failed={provinces.isError}
      onRetry={() => void provinces.refetch()}
      onOpen={() => setRequested(true)}
      onSelect={(code) =>
        onChange({ code, name: options.find((option) => option.value === code)?.label ?? "" })
      }
      onClear={() => onChange({ code: "", name: "" })}
      hasError={Boolean(error)}
      describedBy={describedBy}
    />
  );
}
