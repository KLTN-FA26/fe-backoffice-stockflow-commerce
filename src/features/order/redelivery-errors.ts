/**
 * Giao lại / rút quyết định / gợi ý phí — lỗi API → câu tiếng Việt (D58; §2.C, §2.C'', §2.D). Rẽ nhánh theo `errorCode` và
 * `fieldErrors[].field` / `.code`, không theo message.
 */

import {
  DELIVERY_FAILURE_ERROR_MESSAGES,
  FEE_SUGGESTION_ERROR_MESSAGES,
  REDELIVERY_LABELS,
} from "@/constants";
import { ApiError } from "@/lib/api/error";

import { DELIVERY_FAILURE_STALE_CODES } from "./delivery-failure-errors";
import { commonErrorView, fallback, isDeliveryFailureErrorCode } from "./errors";

import type { CodedFieldError } from "./delivery-failure-errors";
import type { OrderErrorView, ServerFieldMap } from "./errors";

const D = REDELIVERY_LABELS.decide;
const W = REDELIVERY_LABELS.withdraw;

/** Dữ liệu trên màn đã cũ → đóng hộp thoại giao lại, tải lại (cột "Tải lại?" của §2.C). */
export const REDELIVERY_STALE_CODES: readonly string[] = [
  ...DELIVERY_FAILURE_STALE_CODES,
  "DELIVERY_FAILURE_GOODS_NOT_RECEIVED",
  "DELIVERY_FAILURE_NO_NEXT_BATCH",
  "DELIVERY_BATCH_NOT_NEXT",
];

/** Rút quyết định: chỉ hồ sơ đã đổi / không còn (§2.C''). */
export const WITHDRAW_STALE_CODES: readonly string[] = DELIVERY_FAILURE_STALE_CODES;

/** Gợi ý phí: ca không còn chờ quyết / đợt đã đổi → tải lại dữ liệu đơn (hộp thoại vẫn mở, câu hiện cạnh nút). */
export const FEE_SUGGESTION_STALE_CODES: readonly string[] = [
  "DELIVERY_FAILURE_INVALID_TRANSITION",
  "DELIVERY_BATCH_NOT_NEXT",
  "DELIVERY_FAILURE_NO_NEXT_BATCH",
];

export function redeliveryErrorView(error: ApiError): OrderErrorView {
  const title = D.failedTitle;
  const traceId = error.traceId;
  if (isDeliveryFailureErrorCode(error.code)) {
    return { title, detail: DELIVERY_FAILURE_ERROR_MESSAGES[error.code], traceId };
  }
  if (error.code === "VALIDATION_FAILED") {
    // Không field: lô không thuộc đợt giao nào → chỉ giao lại bằng chuyến riêng
    const noField = Object.keys(error.fieldErrors ?? {}).length === 0;
    return { title, detail: noField ? D.notInBatch : "Kiểm tra lại các ô đã nhập.", traceId };
  }
  if (error.code === "FORBIDDEN") return { title, detail: D.forbidden, traceId };
  return (
    commonErrorView(error, title, "ghi quyết định") ?? fallback(error, title, "ghi quyết định")
  );
}

export function withdrawErrorView(error: ApiError): OrderErrorView {
  const title = W.failedTitle;
  const traceId = error.traceId;
  if (error.code === "DELIVERY_FAILURE_INVALID_TRANSITION") {
    return {
      title,
      detail:
        "Không rút được: kho đã release chuyến giao lại (muốn dừng thì chấm dứt), hoặc quyết định này có từ trước khi có chức năng rút. Dữ liệu đã được tải lại.",
      traceId,
    };
  }
  if (isDeliveryFailureErrorCode(error.code)) {
    return { title, detail: DELIVERY_FAILURE_ERROR_MESSAGES[error.code], traceId };
  }
  if (error.code === "VALIDATION_FAILED") return { title, detail: W.noteRequired, traceId };
  return (
    commonErrorView(error, title, "rút quyết định") ?? fallback(error, title, "rút quyết định")
  );
}

/** Câu cạnh nút "Gợi ý phí" (§2.D) — lỗi không làm hỏng hộp thoại, Sale vẫn nhập phí tay. */
export function feeSuggestionErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (Object.hasOwn(FEE_SUGGESTION_ERROR_MESSAGES, error.code)) {
      return FEE_SUGGESTION_ERROR_MESSAGES[
        error.code as keyof typeof FEE_SUGGESTION_ERROR_MESSAGES
      ];
    }
    if (isDeliveryFailureErrorCode(error.code)) return DELIVERY_FAILURE_ERROR_MESSAGES[error.code];
  }
  return REDELIVERY_LABELS.suggestion.failedTitle;
}

type RedeliveryField = "mode" | "cause" | "fee" | "feeSuggestionId" | "note";

/** BE `DeliveryFailureCaseRequests.Redelivery` → ô form. `travelsWithBatchId` lỗi → báo ở ô cách giao lại. */
export const REDELIVERY_FIELD_ERRORS = {
  mode: { field: "mode", message: D.modeRequired },
  cause: { field: "cause", message: D.causeRequired },
  redeliveryFee: { field: "fee", message: REDELIVERY_LABELS.fee.required },
  travelsWithBatchId: { field: "mode", message: D.batchMissing },
  feeSuggestionId: { field: "feeSuggestionId", message: D.suggestionMismatch },
  note: { field: "note", message: D.noteRequired },
} as const satisfies ServerFieldMap<RedeliveryField>;

/** `redeliveryFee` code `CustomerCause`: phí > 0 với nguyên nhân không phải của khách. */
export const REDELIVERY_CODED_FIELD_ERRORS: readonly CodedFieldError<RedeliveryField>[] = [
  { beField: "redeliveryFee", code: "CustomerCause", field: "fee", message: D.customerCauseOnly },
];

export const WITHDRAW_FIELD_ERRORS = {
  note: { field: "note", message: W.noteRequired },
} as const satisfies ServerFieldMap<"note">;
