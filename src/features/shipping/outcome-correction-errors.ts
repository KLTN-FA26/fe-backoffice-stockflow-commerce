/**
 * Shipping — câu tiếng Việt cho lỗi "Sửa kết quả giao" (hợp đồng P6 §Lỗi). `DELIVERY_CORRECTION_RETURNED_CARTON` nêu mã các thùng
 * đã nhập phiếu Hàng hoàn (`details.packageIds`; id lạ thì bỏ, không hiện UUID). Lỗi từng thùng / sự cố như nhập thay (P5).
 */

import { OUTCOME_CORRECTION_DETAIL_MESSAGES as D } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { codesOf, deliveryRecordErrorMessage, detailIds } from "./delivery-record-errors";
import { shippingErrorMessage } from "./errors";

export function outcomeCorrectionErrorMessage(
  error: unknown,
  labelOf: (packageId: string) => string | undefined = () => undefined,
): string {
  if (error instanceof ApiError && error.code === "DELIVERY_CORRECTION_RETURNED_CARTON") {
    const base = shippingErrorMessage(error);
    const codes = codesOf(detailIds(error, "packageIds"), labelOf);
    return codes ? `${base} ${D.returnedCartons(codes)}` : base;
  }
  return deliveryRecordErrorMessage(error, labelOf);
}
