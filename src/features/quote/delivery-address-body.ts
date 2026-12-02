/**
 * VC-7 (HOP-DONG-API shipping-fee-2026-12-01 §1.7): the new delivery address form ↔ `SaveAddressRequest` of
 * `POST /customers/{customerId}/addresses`. Pure — no API call.
 */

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
  };
}
