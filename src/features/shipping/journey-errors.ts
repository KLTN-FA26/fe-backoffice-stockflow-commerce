/**
 * Shipping — câu tiếng Việt cho lỗi nhập thay mốc hành trình (hợp đồng P4 §Lỗi). `TRIP_SHIPMENTS_PENDING` ("Về kho" khi còn lô
 * `HANDED_OVER`, BR-55) nêu tên các lô BE gửi ở `details.shipmentCodes`; mã khác dùng bảng chung `SHIPPING_ERROR_MESSAGES`.
 */

import { SHIPPING_JOURNEY_PENDING_MESSAGE } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { shippingErrorMessage } from "./errors";

/** Mã các lô còn chờ kết quả giao mà BE nêu (`details.shipmentCodes`); vắng / sai dạng → rỗng (không bịa). */
export function pendingShipmentCodesOf(error: unknown): readonly string[] {
  if (!(error instanceof ApiError) || error.code !== "TRIP_SHIPMENTS_PENDING") return [];
  const raw: unknown = error.details?.shipmentCodes;
  return Array.isArray(raw)
    ? raw.filter((code): code is string => typeof code === "string" && code.trim() !== "")
    : [];
}

export function journeyErrorMessage(error: unknown): string {
  const pending = pendingShipmentCodesOf(error);
  if (pending.length > 0) return SHIPPING_JOURNEY_PENDING_MESSAGE(pending.join(", "));
  return shippingErrorMessage(error);
}
