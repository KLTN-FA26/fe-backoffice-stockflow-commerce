/** Lỗi BE của Đơn sản xuất → câu tiếng Việt; không bao giờ hiện message tiếng Anh của BE. */

import { z } from "zod";

import { PRODUCER_PRINT_METHOD_LABELS, PRODUCTION_ERROR_MESSAGES } from "@/constants";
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

/**
 * `details` của 409 `PRODUCER_PRINT_METHOD_NOT_DECLARED` (FE-02 §B11): `lines[]` mỗi dòng mang cách in của chính nó —
 * liệt kê từ đây, không từ `printMethod` (chỉ là của dòng đầu). Dữ liệu mạng → parse, sai dạng thì về câu chung.
 */
const printMethodRefusalSchema = z.object({
  producer: z.string().nullish(),
  lines: z.array(z.object({ sku: z.string(), printMethod: z.string() })).min(1),
});

export function producerPrintMethodMessage(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.code !== "PRODUCER_PRINT_METHOD_NOT_DECLARED")
    return null;
  const parsed = printMethodRefusalSchema.safeParse(error.details);
  if (!parsed.success) return null;
  const lines = parsed.data.lines
    .map((line) => PRODUCER_PRINT_METHOD_LABELS.line(line.sku, line.printMethod))
    .join(", ");
  return PRODUCER_PRINT_METHOD_LABELS.notDeclared(parsed.data.producer ?? null, lines);
}

export const productionOrderErrorMessage = (error: unknown): string =>
  producerPrintMethodMessage(error) ??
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
    // HOP-DONG-API 18/12 §8.3: phương án vừa đổi — tải lại để lập theo xưởng mới
    "PRODUCTION_ORDER_PRODUCER_NOT_ROUTED",
  ]);

export const isForbiddenError = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 403 || error.code === "FORBIDDEN");

export const isNotFoundError = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 404 || error.code === "OUT_OF_DATA_SCOPE");
