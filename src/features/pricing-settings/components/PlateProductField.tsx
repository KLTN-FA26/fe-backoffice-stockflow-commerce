"use client";

import { useState } from "react";

import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";
import { PRICING_LIMITS } from "@/constants/pricing-settings";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useProductOptions } from "@/lib/references/catalog-variants";

import { FormField } from "@/components/shared/FormField";
import { COMBOBOX_ITEM_CLASS, InputCombobox } from "@/components/shared/InputCombobox";
import { CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";

interface PlateProductFieldProps {
  value: string;
  label: string;
  disabled: boolean;
  onChange: (id: string) => void;
}

export function PlateProductField({ value, label, disabled, onChange }: PlateProductFieldProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState(label);
  const products = useProductOptions(
    useDebouncedValue(search, PRICING_LIMITS.debounceMs),
    open && !disabled,
  );
  return (
    <FormField id="plate-product" label={L.product}>
      <InputCombobox
        id="plate-product"
        open={open}
        onOpenChange={setOpen}
        search={search}
        onSearchChange={setSearch}
        shouldFilter={false}
        displayValue={value ? chosen : L.allProducts}
        placeholder={L.allProducts}
        searchPlaceholder={L.product}
        ariaLabel={L.product}
        disabled={disabled}
        onClear={() => onChange("")}
      >
        <CommandList>
          <CommandEmpty>{products.isPending ? L.loading : L.empty}</CommandEmpty>
          <CommandGroup>
            {(products.data?.items ?? []).map((p) => (
              <CommandItem
                key={p.productId}
                value={p.productId}
                className={COMBOBOX_ITEM_CLASS}
                onSelect={() => {
                  onChange(p.productId);
                  setChosen(p.name);
                  setOpen(false);
                }}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">{p.name}</span>
                  <span className="text-ink-secondary truncate text-xs">{p.code}</span>
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </InputCombobox>
    </FormField>
  );
}
