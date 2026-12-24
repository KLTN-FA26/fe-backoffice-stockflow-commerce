"use client";

import { PLATE_PRICE_LABELS as L } from "@/constants/labels-plate-price";

import { SelectItem, SelectTrigger, SelectValue } from "@/components/shared/combobox-select";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { fieldA11y, FormField } from "@/components/shared/FormField";
import { FormSelect } from "@/components/shared/FormSelect";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";

interface ProductTypeFieldProps {
  types: { id: string; name: string }[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

/** The product type that gets a price of its own: only those without one are offered. */
export function ProductTypeField({ types, value, onChange, error }: ProductTypeFieldProps) {
  return (
    <FormField id="plate-price-type" label={L.productType} required error={error}>
      <FormSelect value={value} onValueChange={onChange}>
        <SelectTrigger {...fieldA11y("plate-price-type", error)} className={FORM_SELECT_CLASS}>
          <SelectValue placeholder={L.pickType} />
        </SelectTrigger>
        <TitledSelectContent title={L.productType}>
          {types.map((type) => (
            <SelectItem key={type.id} value={type.id}>
              {type.name}
            </SelectItem>
          ))}
        </TitledSelectContent>
      </FormSelect>
    </FormField>
  );
}
