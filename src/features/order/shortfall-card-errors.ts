/** Thẻ giao thiếu — lỗi API → câu tiếng Việt (hợp đồng API P7 §Lỗi, P8 §L1, §L4). Theo `error.code`. */

import { SHORTFALL_ERROR_MESSAGES, SHORTFALL_LABELS } from "@/constants";

import { ORDER_STALE_ERROR_CODES, commonErrorView, fallback } from "./errors";

import type { ApiError } from "@/lib/api/error";
import type { OrderErrorView, ServerFieldMap } from "./errors";

/** Thẻ đã đổi / hướng không còn / đợt sau đã đổi (P8 §L1: DELIVERY_BATCH_NOT_NEXT) → đóng hộp thoại, tải lại thẻ. */
export const SHORTFALL_STALE_CODES: readonly string[] = [
  ...ORDER_STALE_ERROR_CODES.filter((code) => code !== "CONFLICT"),
  "SHORTFALL_CARD_NOT_ACTIONABLE",
  "SHORTFALL_CARD_NOT_FOUND",
  "DELIVERY_BATCH_NOT_NEXT",
];

const isShortfallCode = (code: string): code is keyof typeof SHORTFALL_ERROR_MESSAGES =>
  Object.hasOwn(SHORTFALL_ERROR_MESSAGES, code);

export function shortfallErrorView(error: ApiError): OrderErrorView {
  const title = SHORTFALL_LABELS.execute.failedTitle;
  if (isShortfallCode(error.code)) {
    return { title, detail: SHORTFALL_ERROR_MESSAGES[error.code], traceId: error.traceId };
  }
  return (
    commonErrorView(error, title, "thực hiện thẻ giao thiếu") ??
    fallback(error, title, "thực hiện thẻ giao thiếu")
  );
}

/** 400 VALIDATION_FAILED của `/execution` (P8 §L1): thiếu `choice` trên thẻ SENT, `targetBatchId` sai → ô hướng. */
export const EXECUTION_FIELD_ERRORS = {
  choice: { field: "choice", message: SHORTFALL_LABELS.execute.choiceRequired },
  targetBatchId: { field: "choice", message: SHORTFALL_LABELS.execute.choiceUnavailable },
} as const satisfies ServerFieldMap<"choice">;
