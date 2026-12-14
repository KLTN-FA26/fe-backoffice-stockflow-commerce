/**
 * Lỗi BE của danh mục xe (`VehicleController`) → câu tiếng Việt. Rẽ nhánh theo `errorCode` và mã lỗi từng ô
 * (`fieldErrors[].code`), không lộ câu tiếng Anh.
 */

import { VEHICLE_ERROR_MESSAGES as MESSAGES, VEHICLE_ON_TRIP_MESSAGE } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { tripCodeOfError } from "@/lib/api/error-details";

const known = (code: string | undefined): string | undefined =>
  code && Object.hasOwn(MESSAGES, code) ? MESSAGES[code] : undefined;

/** Câu cho một ô: theo mã lỗi ô của BE, không có thì câu BE đã dịch cho ô đó. */
export function vehicleFieldMessage(error: unknown, field: string): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  return known(error.fieldCodes?.[field]) ?? error.fieldErrors?.[field];
}

export function vehicleErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return MESSAGES.generic ?? "";
  if (error.code === "VALIDATION_FAILED") {
    const [field] = Object.keys(error.fieldErrors ?? {});
    const detail = field ? vehicleFieldMessage(error, field) : undefined;
    return detail ?? MESSAGES.VALIDATION_FAILED ?? "";
  }
  // Docs 09 BR-49: Ngưng / bảo dưỡng / chuyển kho khi đang ở chuyến chưa về kho — nêu mã chuyến nếu BE gửi
  if (error.code === "VEHICLE_ON_TRIP") {
    const loadCode = tripCodeOfError(error);
    if (loadCode) return VEHICLE_ON_TRIP_MESSAGE(loadCode);
  }
  const message = known(error.code);
  if (message) return message;
  if (error.status === 403) return MESSAGES.FORBIDDEN ?? "";
  return MESSAGES.generic ?? "";
}

/** Dữ liệu trên màn đã cũ (người khác sửa, xe đã chuyển đi) → mutation tải lại danh sách trước khi báo lỗi. */
const STALE_CODES: ReadonlySet<string> = new Set(["OPTIMISTIC_LOCK", "VEHICLE_NOT_FOUND"]);

export function isStaleVehicleError(error: unknown): boolean {
  return error instanceof ApiError && STALE_CODES.has(error.code);
}
