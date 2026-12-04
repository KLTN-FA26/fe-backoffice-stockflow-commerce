/**
 * Chuyến cất hàng — map lỗi BE → câu tiếng Việt. Lỗi đặt thùng vào bin dùng chung `putawayConfirmError` (cùng
 * luật cứng với cất một thùng).
 */

import { PUTAWAY_ERROR_MESSAGES, PUTAWAY_TRIP_ERROR_MESSAGES as T } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { putawayConfirmError } from "./errors";

const isTripCode = (code: string): code is keyof typeof T => code in T;

/** Mã làm chuyến trên màn đã cũ (người khác / bộ quét đổi) → màn tải lại thay vì giữ form. */
const STALE = new Set([
  "PUTAWAY_TRIP_INVALID_STATE",
  "PUTAWAY_TRIP_NOT_FOUND",
  "PUTAWAY_TRIP_ALREADY_OPEN",
]);

export interface TripError {
  message: string;
  stale: boolean;
}

export function tripErrorMessage(error: unknown): TripError {
  if (!(error instanceof ApiError))
    return { message: PUTAWAY_ERROR_MESSAGES.generic, stale: false };
  if (isTripCode(error.code)) return { message: T[error.code], stale: STALE.has(error.code) };
  if (
    error.code === "FORBIDDEN" ||
    error.code === "OUT_OF_DATA_SCOPE" ||
    error.code === "NETWORK_ERROR"
  ) {
    return { message: PUTAWAY_ERROR_MESSAGES[error.code], stale: false };
  }
  return { message: error.message || PUTAWAY_ERROR_MESSAGES.generic, stale: false };
}

/**
 * Lỗi cất một thùng trên màn thực hiện (chọn ô kệ thay vì quét): mã của chuyến (thùng không còn trên xe, chuyến đổi
 * trạng thái…) trước, rồi luật cứng của bin dùng chung với cất một thùng (hết chỗ, không lọt, khoá…).
 */
/** Mã của chuyến khi đặt thùng — còn lại (bin khác kho, hết chỗ…) là luật cứng của bin, dùng câu của cất một thùng. */
const PLACE_TRIP_CODES: ReadonlySet<string> = new Set<keyof typeof T>([
  "PUTAWAY_TRIP_ALREADY_OPEN",
  "PUTAWAY_TRIP_NOT_FOUND",
  "PUTAWAY_TRIP_NOT_YOURS",
  "PUTAWAY_TRIP_INVALID_STATE",
  "PUTAWAY_TASK_ON_ANOTHER_TRIP",
  "PUTAWAY_CARTON_NOT_ON_TRIP",
  "STOCK_PACKAGE_HELD",
]);

export function placementErrorMessage(error: unknown, lpn: string): TripError {
  if (error instanceof ApiError && PLACE_TRIP_CODES.has(error.code)) return tripErrorMessage(error);
  const mapped = putawayConfirmError(error, lpn);
  return { message: mapped.message, stale: mapped.stale };
}
