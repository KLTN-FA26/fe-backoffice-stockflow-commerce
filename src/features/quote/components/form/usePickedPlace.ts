"use client";

import { useQueryClient } from "@tanstack/react-query";

import { fetchAddressPlace, matchDivisionByName } from "@/lib/references/address-suggestions";
import {
  fetchVnWards,
  toVnDivisionOptions,
  useVnProvinces,
  vnDivisionKeys,
} from "@/lib/references/vn-divisions";
import { streetOfSuggestion } from "@/features/quote/delivery-address-body";

import type { UseFormReturn } from "react-hook-form";
import type { VnDivisionChoice } from "@/components/backoffice/VnProvinceCombobox";
import type { QuoteAddressFormOutput, QuoteAddressFormValues } from "@/features/quote/types";

const SET = { shouldDirty: true, shouldValidate: true } as const;
type Form = UseFormReturn<QuoteAddressFormValues, unknown, QuoteAddressFormOutput>;

const choiceOf = (options: ReturnType<typeof toVnDivisionOptions>, code: string | null) => {
  const option = code ? options.find((item) => item.value === code) : undefined;
  return option ? { code: option.value, name: option.label } : null;
};

/**
 * Province and ward of the new delivery address, and what picking a Goong suggestion fills (18 BR-13): its point, then
 * the province and the ward when their names match exactly one entry of the VN divisions list (`matchDivisionByName`),
 * and the street without the parts matched. A province changed by hand empties the ward (it belongs to another province).
 * The lists themselves are the shared `VnDivisionFields`'; this only writes the form.
 */
export function usePickedPlace(form: Form) {
  const { setValue } = form;
  const provinces = useVnProvinces();
  const queryClient = useQueryClient();

  const setProvince = ({ code, name }: VnDivisionChoice) => {
    setValue("provinceCode", code, SET);
    setValue("provinceName", name, SET);
    setValue("wardCode", "", { shouldDirty: true });
    setValue("wardName", "", { shouldDirty: true });
  };
  const setWard = ({ code, name }: VnDivisionChoice) => {
    setValue("wardCode", code, SET);
    setValue("wardName", name, SET);
  };
  const pickPlace = async (placeId: string, description: string) => {
    const place = await fetchAddressPlace(placeId);
    if (!place) return;
    setValue("latitude", place.lat);
    setValue("longitude", place.lng);
    const provinceOptions = toVnDivisionOptions(provinces.data);
    const province = choiceOf(
      provinceOptions,
      matchDivisionByName(place.provinceName, provinceOptions),
    );
    if (!province) return;
    setProvince(province);
    const wardOptions = toVnDivisionOptions(
      await queryClient.fetchQuery({
        queryKey: vnDivisionKeys.wards(Number(province.code)),
        queryFn: ({ signal }) => fetchVnWards(Number(province.code), signal),
      }),
    );
    const ward = choiceOf(wardOptions, matchDivisionByName(place.wardName, wardOptions));
    if (ward) setWard(ward);
    const matched = [province.name, ...(ward ? [ward.name] : [])];
    setValue("line1", streetOfSuggestion(description, matched), SET);
  };
  return { setProvince, setWard, pickPlace };
}
