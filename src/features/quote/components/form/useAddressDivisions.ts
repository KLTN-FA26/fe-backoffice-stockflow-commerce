"use client";

import { useQueryClient } from "@tanstack/react-query";

import { fetchAddressPlace, matchDivisionByName } from "@/lib/references/address-suggestions";
import {
  fetchVnWards,
  useVnProvinces,
  useVnWards,
  vnDivisionKeys,
} from "@/lib/references/vn-divisions";
import { streetOfSuggestion } from "@/features/quote/delivery-address-body";

import type { UseFormReturn } from "react-hook-form";
import type { VnDivision } from "@/lib/references/vn-divisions";
import type { QuoteAddressFormOutput, QuoteAddressFormValues } from "@/features/quote/types";

const SET = { shouldDirty: true, shouldValidate: true } as const;
type Form = UseFormReturn<QuoteAddressFormValues, unknown, QuoteAddressFormOutput>;

export const toDivisionOptions = (items: readonly VnDivision[] = []) =>
  items.map((item) => ({
    value: String(item.code),
    label: item.name,
    keywords: [item.codename.replaceAll("_", " ")],
  }));
const labelOf = (options: readonly { value: string; label: string }[], value: string) =>
  options.find((option) => option.value === value)?.label ?? "";

/**
 * Province / ward of the new delivery address and what picking a Goong suggestion fills (18 BR-13): its point, then the
 * province and the ward when their names match exactly one entry of the VN divisions list (`matchDivisionByName`), and
 * the street without the parts matched. A province changed by hand empties the ward (it belongs to another province).
 */
export function useAddressDivisions(form: Form, provinceCode: string | undefined) {
  const { setValue } = form;
  const provinces = useVnProvinces();
  const wards = useVnWards(provinceCode ? Number(provinceCode) : null);
  const wardOptions = toDivisionOptions(wards.data);
  const queryClient = useQueryClient();

  const setProvince = (code: string, name: string) => {
    setValue("provinceCode", code, SET);
    setValue("provinceName", name, SET);
    setValue("wardCode", "", { shouldDirty: true });
    setValue("wardName", "", { shouldDirty: true });
  };
  const setWard = (code: string, name = labelOf(wardOptions, code)) => {
    setValue("wardCode", code, SET);
    setValue("wardName", name, SET);
  };
  const pickPlace = async (placeId: string, description: string) => {
    const place = await fetchAddressPlace(placeId);
    if (!place) return;
    setValue("latitude", place.lat);
    setValue("longitude", place.lng);
    const provinceOptions = toDivisionOptions(provinces.data);
    const code = matchDivisionByName(place.provinceName, provinceOptions);
    if (!code) return;
    setProvince(code, labelOf(provinceOptions, code));
    const list = toDivisionOptions(
      await queryClient.fetchQuery({
        queryKey: vnDivisionKeys.wards(Number(code)),
        queryFn: ({ signal }) => fetchVnWards(Number(code), signal),
      }),
    );
    const ward = matchDivisionByName(place.wardName, list);
    if (ward) setWard(ward, labelOf(list, ward));
    const matched = [labelOf(provinceOptions, code), ...(ward ? [labelOf(list, ward)] : [])];
    setValue("line1", streetOfSuggestion(description, matched), SET);
  };
  return { wards, wardOptions, setProvince, setWard, pickPlace };
}
