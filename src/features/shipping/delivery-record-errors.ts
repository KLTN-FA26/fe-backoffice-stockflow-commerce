/**
 * Shipping — câu tiếng Việt cho lỗi nhập thay kết quả giao / ghi sự cố (hợp đồng P5 §Lỗi). Lỗi có danh sách thùng
 * (`details.missingPackageIds`, `details.unknownPackageIds`, `details.packageIds`) nêu mã thùng (tra từ các thùng của lô; id lạ
 * thì bỏ, không hiện UUID). `SHIPMENT_ALREADY_SETTLED` có câu riêng cho việc ghi kết quả. Mã khác dùng bảng chung.
 */

import {
  DELIVERY_RECORD_DETAIL_MESSAGES as D,
  DELIVERY_RECORD_SETTLED_MESSAGE,
  SHIPPING_ERROR_MESSAGES,
} from "@/constants";
import { ApiError } from "@/lib/api/error";

import { shippingErrorMessage } from "./errors";

/** Mảng id trong `details[key]`; vắng / sai dạng → rỗng (không bịa). */
export function detailIds(error: ApiError, key: string): string[] {
  const raw: unknown = error.details?.[key];
  return Array.isArray(raw)
    ? raw.filter((id): id is string => typeof id === "string" && id.trim() !== "")
    : [];
}

export function codesOf(
  ids: readonly string[],
  labelOf: (id: string) => string | undefined,
): string {
  return ids.flatMap((id) => labelOf(id) ?? []).join(", ");
}

export function deliveryRecordErrorMessage(
  error: unknown,
  labelOf: (packageId: string) => string | undefined = () => undefined,
): string {
  if (!(error instanceof ApiError)) return shippingErrorMessage(error);
  if (error.code === "SHIPMENT_ALREADY_SETTLED") return DELIVERY_RECORD_SETTLED_MESSAGE;
  const base = shippingErrorMessage(error);
  if (error.code === "DELIVERY_CARTONS_INCOMPLETE") {
    const missing = codesOf(detailIds(error, "missingPackageIds"), labelOf);
    const unknown = codesOf(detailIds(error, "unknownPackageIds"), labelOf);
    return [
      SHIPPING_ERROR_MESSAGES.DELIVERY_CARTONS_INCOMPLETE,
      missing && D.cartonsMissing(missing),
      unknown && D.cartonsUnknown(unknown),
    ]
      .filter(Boolean)
      .join(" ");
  }
  if (error.code === "DELIVERY_INCIDENT_REQUIRED") {
    const codes = codesOf(detailIds(error, "packageIds"), labelOf);
    return codes ? `${base} ${D.incidentFor(codes)}` : base;
  }
  return base;
}
