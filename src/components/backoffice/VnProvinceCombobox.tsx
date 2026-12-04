"use client";

import { useState } from "react";

import { toVnDivisionOptions, useVnProvinces } from "@/lib/references/vn-divisions";
import { OptionCombobox } from "@/components/shared/OptionCombobox";

import type { OptionComboboxText } from "@/components/shared/OptionCombobox";

/** A VN province or ward as an address stores it: the list's numeric code as a string, and its name ("" = none). */
export interface VnDivisionChoice {
  code: string;
  name: string;
}

/**
 * A VN province (2 levels since 07/2025) from the public divisions list (`lib/references/vn-divisions`; the BE keeps no
 * province list) on `OptionCombobox`. Picking sets code and name together and ✕ (`clearable`) empties both, so a form
 * never holds one without the other. `lazy`: the list is fetched only once the user opens the box — the current value
 * shows from the stored name, and a form that never touches the field calls no third-party API.
 */
export function VnProvinceCombobox({
  id,
  text,
  value,
  onChange,
  lazy = false,
  clearable = false,
  openOnClick = false,
  hasError,
  describedBy,
}: {
  id: string;
  text: OptionComboboxText;
  value: VnDivisionChoice;
  onChange: (next: VnDivisionChoice) => void;
  lazy?: boolean;
  clearable?: boolean;
  openOnClick?: boolean;
  hasError?: boolean;
  describedBy?: string;
}) {
  const [requested, setRequested] = useState(!lazy);
  const provinces = useVnProvinces(requested);
  const options = toVnDivisionOptions(provinces.data);
  return (
    <OptionCombobox
      openOnClick={openOnClick}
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
      onClear={clearable ? () => onChange({ code: "", name: "" }) : undefined}
      hasError={hasError}
      describedBy={describedBy}
    />
  );
}
