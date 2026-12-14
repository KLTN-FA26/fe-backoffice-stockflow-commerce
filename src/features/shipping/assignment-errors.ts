/**
 * Shipping — lỗi bận của phân xe & tài xế (hợp đồng P2; docs 09 BR-49): 409 LOAD_VEHICLE_BUSY / LOAD_DRIVER_BUSY nêu chuyến đang
 * giữ xe / tài xế. Tách khỏi `errors.ts` để file đó dưới giới hạn 200 dòng.
 */

import { SHIPPING_ASSIGNMENT_BUSY_MESSAGES } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { tripCodeOfError } from "@/lib/api/error-details";

/**
 * BR-49: xe / tài xế đang ở chuyến khác (409 LOAD_VEHICLE_BUSY / LOAD_DRIVER_BUSY) — nêu mã chuyến khi BE gửi
 * (`details.loadCode`); không có mã thì câu chung của `SHIPPING_ERROR_MESSAGES`.
 */
export function busyErrorMessage(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const code = error.code;
  if (code !== "LOAD_VEHICLE_BUSY" && code !== "LOAD_DRIVER_BUSY") return undefined;
  const loadCode = tripCodeOfError(error);
  return loadCode ? SHIPPING_ASSIGNMENT_BUSY_MESSAGES[code](loadCode) : undefined;
}
