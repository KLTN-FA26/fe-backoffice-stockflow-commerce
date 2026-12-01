/**
 * VC-7 (HOP-DONG-API shipping-fee-2026-12-01 §1.7): the new delivery address form ↔ `SaveAddressRequest` of
 * `POST /customers/{customerId}/addresses`. Pure — no API call.
 */

import { ADDRESS_GEO_SOURCE } from "@/constants";

import type {
  QuoteAddressFormOutput,
  QuoteAddressFormValues,
  QuoteDeliveryAddressInput,
} from "./types";

export const EMPTY_ADDRESS_FORM: QuoteAddressFormValues = {
  recipientName: "",
  phone: "",
  line1: "",
  line2: "",
  provinceCode: "",
  provinceName: "",
  wardCode: "",
  wardName: "",
  latitude: null,
  longitude: null,
};

/** VC-7 (§1.7): a SHIPPING address, never the default (the customer's default stays theirs to set). */
export function toDeliveryAddressBody(values: QuoteAddressFormOutput): QuoteDeliveryAddressInput {
  return {
    type: "SHIPPING",
    recipientName: values.recipientName,
    phone: values.phone,
    line1: values.line1,
    ...(values.line2 ? { line2: values.line2 } : {}),
    wardCode: values.wardCode,
    wardName: values.wardName,
    provinceCode: values.provinceCode,
    provinceName: values.provinceName,
    countryCode: "VN",
    defaultAddress: false,
    // 18 BR-13: the point of the picked suggestion, all three or none.
    ...(values.latitude !== null && values.longitude !== null
      ? { latitude: values.latitude, longitude: values.longitude, geoSource: ADDRESS_GEO_SOURCE }
      : {}),
  };
}

/**
 * The street part of a Goong suggestion: its trailing ", <phường>, <tỉnh>" dropped once those were matched into the ward
 * and province fields (18 BR-13), so the saved address does not repeat them. Anything not matched stays in the street.
 */
export function streetOfSuggestion(description: string, matched: readonly string[]): string {
  const same = (a: string, b: string) =>
    a.trim().normalize("NFC").toLocaleLowerCase("vi") ===
    b.trim().normalize("NFC").toLocaleLowerCase("vi");
  const parts = description.split(",");
  while (parts.length > 1 && matched.some((name) => same(parts[parts.length - 1] ?? "", name)))
    parts.pop();
  return parts.join(",").trim();
}
