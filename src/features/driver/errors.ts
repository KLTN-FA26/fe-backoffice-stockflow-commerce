/**
 * Lỗi BE của hồ sơ tài xế (`DriverController`) → câu tiếng Việt. Rẽ nhánh theo `errorCode` và mã lỗi từng ô
 * (`fieldErrors[].code`), không lộ câu tiếng Anh.
 */

import { DRIVER_ERROR_MESSAGES as MESSAGES } from "@/constants";
import { ApiError } from "@/lib/api/error";

const known = (code: string | undefined): string | undefined =>
  code && Object.hasOwn(MESSAGES, code) ? MESSAGES[code] : undefined;

/** Câu cho một ô: theo mã lỗi ô của BE, không có thì câu BE đã dịch cho ô đó. */
export function driverFieldMessage(error: unknown, field: string): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  return known(error.fieldCodes?.[field]) ?? error.fieldErrors?.[field];
}

export function driverErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return MESSAGES.generic ?? "";
  if (error.code === "VALIDATION_FAILED") {
    const [field] = Object.keys(error.fieldErrors ?? {});
    const detail = field ? driverFieldMessage(error, field) : undefined;
    return detail ?? MESSAGES.VALIDATION_FAILED ?? "";
  }
  const message = known(error.code);
  if (message) return message;
  if (error.status === 403) return MESSAGES.FORBIDDEN ?? "";
  return MESSAGES.generic ?? "";
}

/** Dữ liệu trên màn đã cũ (người khác sửa, hồ sơ đã chuyển kho khác) → tải lại danh sách trước khi báo lỗi. */
const STALE_CODES: ReadonlySet<string> = new Set(["OPTIMISTIC_LOCK", "DRIVER_NOT_FOUND"]);

export function isStaleDriverError(error: unknown): boolean {
  return error instanceof ApiError && STALE_CODES.has(error.code);
}
