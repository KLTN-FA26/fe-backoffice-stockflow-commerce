/**
 * Shipping — giá trị mặc định của form hãng và thân yêu cầu `POST / PUT /fulfillment/carriers` (BE `CarrierRequest`).
 * Pure — không gọi mạng.
 */

import type { Carrier, CarrierFormInput, CarrierValues, SaveCarrierInput } from "./types";

export function carrierFormDefaults(carrier: Carrier | null): CarrierFormInput {
  return {
    code: carrier?.code ?? "",
    name: carrier?.name ?? "",
    contactName: carrier?.contactName ?? "",
    contactPhone: carrier?.contactPhone ?? "",
    status: carrier?.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
  };
}

/** Thân yêu cầu: `version` chỉ có khi sửa (phiên bản đã đọc). */
export function carrierRequestBody(
  values: CarrierValues,
  options: { version?: number },
): SaveCarrierInput {
  return {
    code: values.code,
    name: values.name,
    contactName: values.contactName,
    contactPhone: values.contactPhone,
    status: values.status,
    version: options.version,
  };
}
