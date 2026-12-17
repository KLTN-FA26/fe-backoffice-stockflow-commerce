/** Lỗi BE của Đơn sản xuất → câu tiếng Việt; không bao giờ hiện message tiếng Anh của BE. */

import { PRODUCTION_ERROR_MESSAGES } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { apiErrorMessage, isStaleApiError, serverMessageOf } from "@/lib/api/error-message";

/**
 * File của bản thiết kế thiếu / lệch checksum (docs 12 BR-10): BE nêu SKU và loại file trong câu tiếng Việt — điều
 * phối cần biết SKU nào để báo Sale — nên hiện câu của BE; không có thì câu trong constants.
 */
const PRINT_FILE_CODES: ReadonlySet<string> = new Set([
  "PRINT_FILE_MISSING",
  "PRINT_FILE_MISMATCH",
]);

export const productionOrderErrorMessage = (error: unknown): string =>
  (error instanceof ApiError && PRINT_FILE_CODES.has(error.code) ? serverMessageOf(error) : null) ??
  apiErrorMessage(error, PRODUCTION_ERROR_MESSAGES);

/**
 * Dữ liệu đã cũ: version lệch, trạng thái đã đổi ở nơi khác, đợt hết thiếu, SKU không còn trong vòng mẫu — tải lại đơn /
 * lịch / vòng mẫu để lần thử sau đúng.
 */
export const isStaleProductionOrderError = (error: unknown): boolean =>
  isStaleApiError(error, [
    "PRODUCTION_ORDER_STATUS_INVALID",
    "PRODUCTION_ORDER_NOTHING_SHORT",
    "PRODUCTION_ORDER_NOT_FOUND",
    "SAMPLE_ROUND_LINE_NOT_FOUND",
    "PLATE_SET_STATE_INVALID",
  ]);

export const isForbiddenError = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 403 || error.code === "FORBIDDEN");

export const isNotFoundError = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 404 || error.code === "OUT_OF_DATA_SCOPE");
