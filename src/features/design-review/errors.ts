/**
 * Lỗi khi duyệt / trả lại thiết kế (BE `DesignReviewService.java:166-388`, `common/error/ErrorCode.java`). BE trả `message`
 * tiếng Việt → hiện nguyên văn (`DESIGN_PRINT_FILE_INVALID`, `PRINT_CONFIG_NOT_FOUND`, `refusal.design.changed`);
 * `DESIGN_FILES_OUTDATED` cũng hiện nguyên văn (BE viết cho người duyệt). `CUSTOMER_SKU_SOURCE_UNAVAILABLE` và
 * `PRODUCT_NOT_CUSTOMIZABLE` BE trả câu tiếng Anh (`CustomerSkuService.issue`) → FE tự dịch theo mã.
 */

import { DESIGN_PRINT_INFO_LABELS, DESIGN_REVIEW_LABELS } from "@/constants";

import { ApiError } from "@/lib/api/error";
import { errorDetailText } from "@/lib/api/error-details";
import { serverErrorMessage } from "@/lib/api/error-message";

import { DESIGN_PLATE_LABELS, DESIGN_PLATE_REFUSAL_LABELS } from "./plate-labels";

export const DESIGN_REVIEW_ERROR_OVERRIDES: Readonly<Record<string, string>> = {
  NOT_FOUND: `${DESIGN_REVIEW_LABELS.notFoundTitle} (đã được duyệt, trả lại hoặc khách đã xoá).`,
  CUSTOMER_SKU_SOURCE_UNAVAILABLE: DESIGN_REVIEW_LABELS.customerSkuSourceUnavailable,
  PRODUCT_NOT_CUSTOMIZABLE: DESIGN_REVIEW_LABELS.productNotCustomizable,
  // FE-02 §B8: vượt màu dưới chính sách BLOCK — không duyệt được, khách phải giảm màu.
  DESIGN_COLOUR_COUNT_EXCEEDED: DESIGN_PRINT_INFO_LABELS.colourExceeded,
  // KE-HOACH 3.11.4: the plate choice; the BE says these in English.
  PLATE_CHOICE_REQUIRED: DESIGN_PLATE_LABELS.errorRequired,
  PLATE_CHOICE_NOT_ALLOWED: DESIGN_PLATE_LABELS.errorNotAllowed,
  PLATE_SET_INVALID: DESIGN_PLATE_LABELS.errorInvalid,
};

/** Refusals of the plate choice: the options are read again so the dialog offers what the BE allows now. */
export const DESIGN_PLATE_ERROR_CODES = [
  "PLATE_CHOICE_REQUIRED",
  "PLATE_CHOICE_NOT_ALLOWED",
  "PLATE_SET_INVALID",
] as const;

/**
 * Lý do một thiết kế không duyệt được trong "Duyệt tất cả": mã có câu tiếng Việt riêng thì dùng câu đó (BE có mã trả
 * câu tiếng Anh), không thì câu BE trả, không có nữa thì `fallback`. `NOT_FOUND` của một dòng không dịch như lỗi cả
 * request (BE đã nói rõ thiết kế nào).
 */
export function roundOutcomeMessage(
  outcome: { errorCode?: string | null; message?: string | null },
  fallback: string,
): string {
  const code = outcome.errorCode;
  const translated = code && code !== "NOT_FOUND" ? DESIGN_REVIEW_ERROR_OVERRIDES[code] : undefined;
  return translated ?? outcome.message ?? fallback;
}

export function designReviewErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === "PLATE_CHOICE_NOT_ALLOWED") {
    // `details.reason`: why the kind is not offered now (BE `PlateOptions`).
    const reason = errorDetailText(error, "reason");
    const label = reason ? DESIGN_PLATE_REFUSAL_LABELS[reason] : undefined;
    if (label) return DESIGN_PLATE_LABELS.errorNotAllowedReason(label);
  }
  return serverErrorMessage(error, DESIGN_REVIEW_ERROR_OVERRIDES);
}

/** Dữ liệu đã cũ / thiết kế không còn chờ duyệt → tải lại chi tiết; 404 sau đó hiện "không còn chờ duyệt". */
export const DESIGN_STALE_CODES = ["CONFLICT", "OPTIMISTIC_LOCK", "NOT_FOUND"] as const;

/** File khách gửi không dùng được để duyệt → gợi ý trả lại; `DESIGN_FILES_OUTDATED` mở sẵn hộp trả lại. */
export const DESIGN_RETURN_SUGGEST_CODES = [
  "DESIGN_FILES_OUTDATED",
  "DESIGN_PRINT_FILE_INVALID",
] as const;

export function isDesignErrorCode(error: unknown, codes: readonly string[]): boolean {
  return error instanceof ApiError && codes.includes(error.code);
}

/**
 * Không biết kết quả: axios hết giờ / mất mạng (status 0) hoặc BFF hết giờ chờ Spring (502 `BACKEND_UNAVAILABLE`, 504).
 * BE có thể đã duyệt xong → không gửi lại (gửi lại sẽ gặp `CONFLICT`).
 */
export function isUncertainOutcome(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 0 ||
      error.status === 504 ||
      error.code === "NETWORK_ERROR" ||
      error.code === "BACKEND_UNAVAILABLE")
  );
}
