"use client";

import { useState } from "react";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { useVnProvinces } from "@/lib/references/vn-divisions";
import { limitComboboxOptions } from "@/components/shared/combobox-options";
import {
  COMBOBOX_ITEM_CLASS,
  ComboboxMoreHint,
  InputCombobox,
} from "@/components/shared/InputCombobox";
import { CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";

const L = QUOTE_FORM_LABELS.deliveryPlan;
const NOTE = "text-ink-tertiary px-3 py-2 text-xs";

/** The province as the quote stores it: the list's numeric code as a string (as order addresses carry it) and its name. */
export interface ProvinceValue {
  code: string;
  name: string;
}

/**
 * Delivery province of a quote (QF, HOP-DONG-API-2 §C1, E-BO1) on `InputCombobox` + the shared VN divisions list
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
}: {
  id: string;
  value: ProvinceValue;
  onChange: (next: ProvinceValue) => void;
  error?: string;
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [requested, setRequested] = useState(false);
  const provinces = useVnProvinces(requested);
  const { visible, hidden } = limitComboboxOptions(provinces.data ?? [], search, (province) => [
    province.name,
    province.codename.replaceAll("_", " "),
  ]);
  return (
    <InputCombobox
      id={id}
      open={open}
      onOpenChange={(next) => {
        if (next) setRequested(true);
        setOpen(next);
      }}
      displayValue={value.name}
      placeholder={L.provincePlaceholder}
      searchPlaceholder={L.provinceSearch}
      ariaLabel={L.province}
      search={search}
      onSearchChange={setSearch}
      shouldFilter={false}
      hasError={Boolean(error)}
      describedBy={describedBy}
      onClear={() => onChange({ code: "", name: "" })}
    >
      <CommandList>
        {provinces.isError ? (
          <CommandItem
            value="retry"
            forceMount
            className={COMBOBOX_ITEM_CLASS}
            onSelect={() => void provinces.refetch()}
          >
            {`${L.provinceFailed} ${L.provinceRetry}`}
          </CommandItem>
        ) : provinces.isPending ? (
          <p className={NOTE}>{L.provinceLoading}</p>
        ) : (
          <>
            <CommandEmpty className={NOTE}>{L.provinceEmpty}</CommandEmpty>
            <CommandGroup>
              {visible.map((province) => (
                <CommandItem
                  key={province.code}
                  value={String(province.code)}
                  className={COMBOBOX_ITEM_CLASS}
                  onSelect={() => {
                    onChange({ code: String(province.code), name: province.name });
                    setSearch("");
                    setOpen(false);
                  }}
                >
                  {province.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
      {hidden > 0 && <ComboboxMoreHint remaining={hidden} />}
    </InputCombobox>
  );
}
