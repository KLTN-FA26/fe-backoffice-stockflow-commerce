/**
 * A SHIPPING address of the customer's book as Sales type it (VC-7 HOP-DONG-API shipping-fee-2026-12-01 §1.7; 17 §4.7):
 * the form ↔ BE `SaveAddressRequest` of `POST` / `PUT /customers/{customerId}/addresses[/{addressId}]`. Pure — no API call.
 * The point (18 BR-13) comes from a picked Goong suggestion (`GOONG`) or a pin set on the map (`PIN`): all three or none.
 */

import { z } from "zod";

import { ADDRESS_GEO_SOURCES } from "@/constants";
import { CUSTOMER_ADDRESS_DIALOG_LABELS } from "@/constants/labels-customer-address";
import { CUSTOMER_ADDRESS_LIMITS as LIMITS } from "@/constants/numbers";
import { phone } from "@/lib/validation/primitives";

import type { CustomerAddressRef } from "./customer-lookup";

const ADDRESS = CUSTOMER_ADDRESS_DIALOG_LABELS.errors;

const required = (message: string, max: number) =>
  z.string().trim().min(1, message).max(max, ADDRESS.tooLong(max));

/**
 * VC-7 (14 BR-38 mới, HOP-DONG-API §1.7, O-22): người nhận, số điện thoại và phường / xã bắt buộc — đơn cần đủ ba thứ khi lên
 * đơn (`OrderAddressSnapshot`); giới hạn độ dài như BE `SaveAddressRequest`. Toạ độ (18 BR-13): có đủ ba hoặc không có.
 */
export const customerAddressFormSchema = z
  .object({
    recipientName: required(ADDRESS.recipient, LIMITS.recipientNameMax),
    phone: z.string().trim().pipe(phone),
    line1: required(ADDRESS.line1, LIMITS.lineMax),
    line2: z.string().trim().max(LIMITS.lineMax, ADDRESS.tooLong(LIMITS.lineMax)),
    provinceCode: z.string().trim().min(1, ADDRESS.province),
    provinceName: required(ADDRESS.province, LIMITS.divisionNameMax),
    wardCode: z.string().trim().min(1, ADDRESS.ward),
    wardName: required(ADDRESS.ward, LIMITS.divisionNameMax),
    // BR-13 bounds, as BE SaveAddressRequest (Vietnam, islands included): a pin set outside is refused here.
    latitude: z.number().min(6, ADDRESS.outside).max(24, ADDRESS.outside).nullable(),
    longitude: z.number().min(102, ADDRESS.outside).max(118, ADDRESS.outside).nullable(),
    geoSource: z.enum(ADDRESS_GEO_SOURCES).nullable(),
  })
  .strict();

/** A point set by hand on the map, kept to 6 decimals (~10 cm) as the suggestions give them. */
export const roundCoordinate = (value: number) => Math.round(value * 1e6) / 1e6;

export type CustomerAddressFormValues = z.input<typeof customerAddressFormSchema>;
export type CustomerAddressFormOutput = z.output<typeof customerAddressFormSchema>;

/** `SaveAddressRequest` (strict mirror): a VN address; the point is whole or absent (BE `@Pattern("GOONG|PIN")`). */
export const saveCustomerAddressInputSchema = z
  .object({
    type: z.enum(["SHIPPING", "BILLING"]),
    recipientName: z.string().min(1).max(200),
    phone: z.string().min(1),
    line1: z.string().min(1).max(255),
    line2: z.string().max(255).optional(),
    wardCode: z.string().min(1).max(20),
    wardName: z.string().min(1).max(120),
    provinceCode: z.string().min(1).max(20),
    provinceName: z.string().min(1).max(120),
    countryCode: z.literal("VN"),
    postalCode: z.string().max(20).optional(),
    defaultAddress: z.boolean(),
    version: z.number().int().min(0).optional(),
    latitude: z.number().min(6).max(24).optional(),
    longitude: z.number().min(102).max(118).optional(),
    geoSource: z.enum(ADDRESS_GEO_SOURCES).optional(),
  })
  .strict();
export type SaveCustomerAddressInput = z.input<typeof saveCustomerAddressInputSchema>;

export const EMPTY_CUSTOMER_ADDRESS_FORM: CustomerAddressFormValues = {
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
  geoSource: null,
};

const geoSourceOf = (source: string | null | undefined) =>
  (ADDRESS_GEO_SOURCES as readonly string[]).includes(source ?? "")
    ? (source as CustomerAddressFormValues["geoSource"])
    : null;

/** A book entry back into the form ("Ghim ngay"): its point is kept only when whole and of a known source. */
export function customerAddressFormOf(address: CustomerAddressRef): CustomerAddressFormValues {
  const geoSource = geoSourceOf(address.geoSource);
  const whole = address.latitude != null && address.longitude != null && geoSource !== null;
  return {
    recipientName: address.recipientName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2 ?? "",
    provinceCode: address.provinceCode ?? "",
    provinceName: address.provinceName,
    wardCode: address.wardCode ?? "",
    wardName: address.wardName,
    latitude: whole ? (address.latitude ?? null) : null,
    longitude: whole ? (address.longitude ?? null) : null,
    geoSource: whole ? geoSource : null,
  };
}

/**
 * The request body. A new address (VC-7 §1.7) is SHIPPING and never the default (the customer's default stays theirs);
 * editing one keeps what the form does not show — its type, default flag, postal code — and sends its version.
 */
export function toSaveCustomerAddressBody(
  values: CustomerAddressFormOutput,
  existing?: CustomerAddressRef,
): SaveCustomerAddressInput {
  const { latitude, longitude, geoSource } = values;
  return {
    type: existing?.type ?? "SHIPPING",
    recipientName: values.recipientName,
    phone: values.phone,
    line1: values.line1,
    ...(values.line2 ? { line2: values.line2 } : {}),
    wardCode: values.wardCode,
    wardName: values.wardName,
    provinceCode: values.provinceCode,
    provinceName: values.provinceName,
    countryCode: "VN",
    ...(existing?.postalCode ? { postalCode: existing.postalCode } : {}),
    defaultAddress: existing?.defaultAddress ?? false,
    ...(existing?.version != null ? { version: existing.version } : {}),
    // 18 BR-13: the point, all three or none.
    ...(latitude !== null && longitude !== null && geoSource !== null
      ? { latitude, longitude, geoSource }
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
