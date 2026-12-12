/** Thẻ giao thiếu / huỷ bớt — lỗi API → câu tiếng Việt (hợp đồng API P7 §Lỗi). Theo `error.code`. */

import { SHORTFALL_ERROR_MESSAGES, SHORTFALL_LABELS } from "@/constants";

import { ORDER_STALE_ERROR_CODES, commonErrorView, fallback } from "./errors";

import type { ApiError } from "@/lib/api/error";
import type { OrderErrorView, ServerFieldMap } from "./errors";

/** Thẻ đã đổi / hướng không còn → đóng hộp thoại, tải lại. */
export const SHORTFALL_STALE_CODES: readonly string[] = [
  ...ORDER_STALE_ERROR_CODES.filter((code) => code !== "CONFLICT"),
  "SHORTFALL_CARD_NOT_ACTIONABLE",
  "SHORTFALL_CARD_NOT_FOUND",
];

const isShortfallCode = (code: string): code is keyof typeof SHORTFALL_ERROR_MESSAGES =>
  Object.hasOwn(SHORTFALL_ERROR_MESSAGES, code);

export type ShortfallCommand = "execute" | "reverse";

export function shortfallErrorView(error: ApiError, command: ShortfallCommand): OrderErrorView {
  const title =
    command === "execute"
      ? SHORTFALL_LABELS.execute.failedTitle
      : SHORTFALL_LABELS.reversal.failedTitle;
  const verb = command === "execute" ? "thực hiện thẻ giao thiếu" : "huỷ bớt";
  if (isShortfallCode(error.code)) {
    return { title, detail: SHORTFALL_ERROR_MESSAGES[error.code], traceId: error.traceId };
  }
  return commonErrorView(error, title, verb) ?? fallback(error, title, verb);
}

export const REVERSAL_FIELD_ERRORS = {
  reason: { field: "reason", message: SHORTFALL_LABELS.reversal.reasonRequired },
} as const satisfies ServerFieldMap<"reason">;
