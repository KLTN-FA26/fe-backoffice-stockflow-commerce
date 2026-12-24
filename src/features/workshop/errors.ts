/** Lỗi BE của màn Xưởng in → câu tiếng Việt; không bao giờ hiện message tiếng Anh của BE. */

import { WORKSHOP_ERROR_MESSAGES } from "@/constants";
import { apiErrorMessage, isStaleApiError } from "@/lib/api/error-message";

export const workshopErrorMessage = (error: unknown): string =>
  apiErrorMessage(error, WORKSHOP_ERROR_MESSAGES);

/** Dữ liệu đã cũ (version lệch, xưởng không còn) → tải lại để lần thử sau gửi đúng `version`. */
export const isStaleWorkshopError = (error: unknown): boolean =>
  isStaleApiError(error, ["WORKSHOP_NOT_FOUND"]);
