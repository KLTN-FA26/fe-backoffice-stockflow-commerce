/** Lỗi BE của Đơn sản xuất → câu tiếng Việt; không bao giờ hiện message tiếng Anh của BE. */

import { PRODUCTION_ERROR_MESSAGES } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { apiErrorMessage, isStaleApiError, serverMessageOf } from "@/lib/api/error-message";

/**
 * BE nêu tên trong câu tiếng Việt — SKU và loại file (docs 12 BR-10), hoặc xưởng, SKU và cách in xưởng không in được
 * (ADR-0023); đơn chưa nhận hàng được thì nêu lý do (chưa duyệt mẫu, đã nhận đủ…) — nên hiện câu của BE; không có thì câu
 * trong constants.
 */
const NAMED_REFUSALS: ReadonlySet<string> = new Set([
  "PRINT_FILE_MISSING",
  "PRINT_FILE_MISMATCH",
  "WORKSHOP_CANNOT_PRINT",
  "WAREHOUSE_CANNOT_PRINT",
  "PRODUCTION_ORDER_NOT_RECEIVABLE",
]);

export const productionOrderErrorMessage = (error: unknown): string =>
  (error instanceof ApiError && NAMED_REFUSALS.has(error.code) ? serverMessageOf(error) : null) ??
  apiErrorMessage(error, PRODUCTION_ERROR_MESSAGES);

/**
 * Dữ liệu đã cũ: version lệch, trạng thái đã đổi ở nơi khác, đợt hết thiếu, kho vừa thêm / ngừng xưởng, thùng hỏng đã có
 * đơn bù, SKU không còn trong vòng mẫu, kho đã đếm phiếu bàn giao — tải lại để lần thử sau đúng.
 */
export const isStaleProductionOrderError = (error: unknown): boolean =>
  isStaleApiError(error, [
    "PRODUCTION_ORDER_STATUS_INVALID",
    "PRODUCTION_ORDER_NOTHING_SHORT",
    "PRODUCTION_ORDER_EXCEEDS_SHORTAGE",
    "PRODUCTION_ORDER_NOT_FOUND",
    "PRODUCTION_ORDER_WRITE_OFF_INVALID",
    "PRODUCTION_ORDER_WRITE_OFF_MADE_UP",
    "WORKSHOP_CHOICE_REQUIRED",
    "WORKSHOP_INACTIVE",
    "WORKSHOP_NOT_FOUND",
    "SAMPLE_ROUND_LINE_NOT_FOUND",
    "PLATE_SET_STATE_INVALID",
    "HANDOVER_EXCEEDS_PRODUCTION_ORDER",
    "HANDOVER_COUNTING_STARTED",
    "PRODUCTION_ORDER_NOT_RECEIVABLE",
    "RECEIPT_LINE_NOT_ON_PRODUCTION_ORDER",
    "INVALID_RECEIPT_TRANSITION",
    "GOODS_RECEIPT_NOT_FOUND",
  ]);

export const isForbiddenError = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 403 || error.code === "FORBIDDEN");

export const isNotFoundError = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 404 || error.code === "OUT_OF_DATA_SCOPE");
