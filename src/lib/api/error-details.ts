/**
 * Đọc dữ kiện máy đọc được trong `ApiError.details` (dữ liệu mạng, chưa kiểm hình) — chỉ nhận chuỗi / số, còn lại coi như
 * vắng (không bịa).
 */

import { ApiError } from "./error";

/** `details.<key>` đầu tiên có giá trị chữ (hoặc số) trong `keys`; không có → undefined. */
export function errorDetailText(error: unknown, ...keys: readonly string[]): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  for (const key of keys) {
    const value: unknown = error.details?.[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return undefined;
}

/**
 * Mã chuyến đang giữ xe / tài xế mà BE nêu trong lỗi trùng chuyến (`LOAD_VEHICLE_BUSY`, `LOAD_DRIVER_BUSY`, `VEHICLE_ON_TRIP`,
 * `DRIVER_ON_TRIP` — docs 09 BR-49). ASSUMPTION: BE đặt mã ở `details.loadCode` (hợp đồng P2 chỉ nói "kèm mã chuyến");
 * đọc thêm `busyLoadCode` cho chắc.
 */
export const tripCodeOfError = (error: unknown): string | undefined =>
  errorDetailText(error, "loadCode", "busyLoadCode");
