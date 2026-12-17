/** Lỗi BE của bộ khuôn → câu tiếng Việt; `PLATE_SET_STATE_INVALID` nói rõ hơn theo `details.reason`. */

import {
  PLATE_SET_ERROR_MESSAGES,
  PLATE_SET_FIELD_MESSAGES,
  PLATE_SET_REFUSAL_MESSAGES,
} from "@/constants/labels-plate-set";
import { ApiError } from "@/lib/api/error";
import { apiErrorMessage, isStaleApiError } from "@/lib/api/error-message";

const refusalReason = (error: ApiError): string | null => {
  if (typeof error.details?.clashPlateSetId === "string")
    return PLATE_SET_REFUSAL_MESSAGES.CLASH ?? null;
  const reason = error.details?.reason;
  return typeof reason === "string" ? (PLATE_SET_REFUSAL_MESSAGES[reason] ?? null) : null;
};

/** Câu cho hộp thoại: lý do cụ thể khi BE nêu, rồi câu theo mã lỗi. */
export const plateSetErrorMessage = (error: unknown): string =>
  (error instanceof ApiError && error.code === "PLATE_SET_STATE_INVALID"
    ? refusalReason(error)
    : null) ?? apiErrorMessage(error, PLATE_SET_ERROR_MESSAGES);

/** `PLATE_SET_INVALID` / `VALIDATION_FAILED` → lỗi theo ô (`field.code`), ô form trùng tên trường BE. */
export function plateSetFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || !error.fieldErrors) return {};
  const out: Record<string, string> = {};
  for (const [field, message] of Object.entries(error.fieldErrors)) {
    const code = error.fieldCodes?.[field];
    out[field] = (code ? PLATE_SET_FIELD_MESSAGES[`${field}.${code}`] : undefined) ?? message;
  }
  return out;
}

/** Bộ đã đổi ở nơi khác (version lệch, trạng thái khác): tải lại để lần sau đúng. */
export const isStalePlateSetError = (error: unknown): boolean =>
  isStaleApiError(error, ["PLATE_SET_STATE_INVALID", "PLATE_SET_NOT_FOUND"]);

export const isForbiddenError = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 403 || error.code === "FORBIDDEN");

export const isNotFoundError = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 404 || error.code === "OUT_OF_DATA_SCOPE");
