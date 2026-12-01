"use client";

import { cn } from "cn";

import { toVnDivisionOptions, useVnProvinces, useVnWards } from "@/lib/references/vn-divisions";
import { Alert } from "@/components/shared/Alert";
import { FormField } from "@/components/shared/FormField";
import { OptionCombobox } from "@/components/shared/OptionCombobox";

import { VnProvinceCombobox } from "./VnProvinceCombobox";

import type { ComponentType, ReactNode } from "react";
import type { VnDivisionChoice } from "./VnProvinceCombobox";

/** The words of the two fields; `loading` / `empty` / `failed` / `retry` are the lists' own. */
export interface VnDivisionFieldsText {
  province: { label: string; placeholder: string; search: string };
  ward: { label: string; placeholder: string; needsProvince: string; search: string };
  loading: string;
  empty: string;
  failed: string;
  retry: string;
  /** Above the fields when the province list could not load and the caller's typed inputs (`manual`) take over. */
  manualNotice?: string;
}

/** The frame of one field (label, control, error). Defaults to the shared `FormField`; a feature may pass its own. */
export type VnDivisionFieldFrame = ComponentType<{
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
}>;

/**
 * Province then ward of a VN address (2 levels since 07/2025) from the public divisions list — one field set for every
 * back-office address form. The ward list follows the chosen province and stays disabled until there is one; the caller
 * decides what a change does (a new province must empty the ward: it belongs to another province). A list that fails to
 * load offers a retry inside it, or — with `manual` — the caller's own typed inputs in place of both boxes (the list is a
 * third-party API, and some forms must still be fillable without it; rendered only then, so they register nothing
 * otherwise). No business rule: values in, changes out.
 */
export function VnDivisionFields({
  ids,
  text,
  province,
  ward,
  errors = {},
  onProvinceChange,
  onWardChange,
  clearable = false,
  manual,
  field: Field = FormField,
  className,
}: {
  ids: { province: string; ward: string };
  text: VnDivisionFieldsText;
  province: VnDivisionChoice;
  ward: VnDivisionChoice;
  errors?: { province?: string; ward?: string };
  onProvinceChange: (next: VnDivisionChoice) => void;
  onWardChange: (next: VnDivisionChoice) => void;
  clearable?: boolean;
  manual?: { province: () => ReactNode; ward: () => ReactNode };
  field?: VnDivisionFieldFrame;
  className?: string;
}) {
  const provinces = useVnProvinces();
  const wards = useVnWards(province.code ? Number(province.code) : null);
  const wardOptions = toVnDivisionOptions(wards.data);
  const provincesManual = !!manual && provinces.isError;
  const wardsManual = provincesManual || (!!manual && wards.isError);
  const lists = {
    loading: text.loading,
    empty: text.empty,
    failed: text.failed,
    retry: text.retry,
  };
  const describedBy = (id: string, error?: string) => (error ? `${id}-error` : undefined);

  return (
    <>
      {provincesManual && text.manualNotice && <Alert tone="warning">{text.manualNotice}</Alert>}
      <div className={cn("grid grid-cols-2 gap-3", className)}>
        <Field id={ids.province} label={text.province.label} required error={errors.province}>
          {provincesManual ? (
            manual?.province()
          ) : (
            <VnProvinceCombobox
              id={ids.province}
              text={{
                ...lists,
                ariaLabel: text.province.label,
                placeholder: text.province.placeholder,
                search: text.province.search,
              }}
              value={province}
              onChange={onProvinceChange}
              clearable={clearable}
              hasError={!!errors.province}
              describedBy={describedBy(ids.province, errors.province)}
            />
          )}
        </Field>
        <Field id={ids.ward} label={text.ward.label} required error={errors.ward}>
          {wardsManual ? (
            manual?.ward()
          ) : (
            <OptionCombobox
              id={ids.ward}
              text={{
                ...lists,
                ariaLabel: text.ward.label,
                placeholder: province.code ? text.ward.placeholder : text.ward.needsProvince,
                search: text.ward.search,
              }}
              displayValue={ward.name}
              options={wardOptions}
              loading={wards.isPending}
              failed={wards.isError}
              onRetry={() => void wards.refetch()}
              onSelect={(code) =>
                onWardChange({
                  code,
                  name: wardOptions.find((option) => option.value === code)?.label ?? "",
                })
              }
              onClear={clearable ? () => onWardChange({ code: "", name: "" }) : undefined}
              disabled={!province.code}
              hasError={!!errors.ward}
              describedBy={describedBy(ids.ward, errors.ward)}
            />
          )}
        </Field>
      </div>
    </>
  );
}
