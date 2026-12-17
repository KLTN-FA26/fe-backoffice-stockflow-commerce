import { DESIGN_MOVE_ERROR_MESSAGES } from "@/constants/labels-quote-project";

import { quoteRequestConflictMessage } from "@/lib/validation/quote-request-conflict";

import { ApiError } from "./error";

/**
 * Lỗi chung của BE (`common/error/ErrorCode.java`, bundle messages_vi). Từ BE PR #365 phần lớn lỗi nghiệp vụ 4xx
 * đã có `message` tiếng Việt: màn hình nào dùng `serverErrorMessage` thì hiện câu đó. Câu theo `errorCode` ở
 * đây và trong map của từng module là dự phòng, và là câu chính cho lỗi BE còn trả tiếng Anh (WF-02 N4).
 */
export const COMMON_API_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  NETWORK_ERROR: "Không kết nối được máy chủ. Vui lòng kiểm tra mạng.",
  UNAUTHORIZED: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
  AUTHORIZATION_UNAVAILABLE: "Chưa kiểm tra được quyền truy cập. Vui lòng thử lại sau.",
  MALFORMED_REQUEST: "Dữ liệu gửi lên không hợp lệ.",
  UNSUPPORTED_PARAMETER: "Giá trị tham số không được hỗ trợ.",
  VALIDATION_FAILED: "Dữ liệu chưa hợp lệ. Vui lòng kiểm tra các trường được đánh dấu.",
  OPTIMISTIC_LOCK:
    "Người khác vừa thay đổi bản ghi này. Dữ liệu đã được tải lại, vui lòng thử lại.",
  LOCK_TIMEOUT: "Bản ghi đang được xử lý ở nơi khác. Vui lòng thử lại sau giây lát.",
  CONFLICT: "Thao tác không phù hợp với trạng thái hiện tại. Dữ liệu đã được tải lại.",
  RATE_LIMITED: "Bạn thao tác quá nhanh. Vui lòng chờ một chút rồi thử lại.",
  NOT_FOUND: "Không tìm thấy bản ghi.",
  BACKEND_UNAVAILABLE: "Không kết nối được máy chủ nghiệp vụ.",
  PAYLOAD_TOO_LARGE: "Dữ liệu gửi lên quá lớn.",
  CSRF_REJECTED: "Yêu cầu bị từ chối vì không cùng nguồn. Vui lòng tải lại trang.",
  // Flow audit 2026-12-03 §2.4: thiết kế không chuyển dự án được khi đang ở báo giá chưa xong — mọi màn chuyển thiết kế.
  ...DESIGN_MOVE_ERROR_MESSAGES,
};

export const GENERIC_API_ERROR = "Không thực hiện được thao tác. Vui lòng thử lại.";

/** Câu tiếng Việt cho lỗi: map của module → map chung → câu mặc định. Không hiện `message` của BE (xem `serverErrorMessage`). */
export function apiErrorMessage(
  error: unknown,
  messages: Readonly<Record<string, string>> = {},
  fallback = GENERIC_API_ERROR,
): string {
  if (error instanceof ApiError) {
    return messages[error.code] ?? COMMON_API_ERROR_MESSAGES[error.code] ?? fallback;
  }
  return fallback;
}

/** Lỗi "dữ liệu đã đổi ở nơi khác" → màn hình nên tải lại bản ghi trước khi cho thao tác tiếp. */
export function isStaleApiError(error: unknown, extraCodes: readonly string[] = []): boolean {
  return (
    error instanceof ApiError &&
    ["OPTIMISTIC_LOCK", "CONFLICT", "LOCK_TIMEOUT", ...extraCodes].includes(error.code)
  );
}

/** `fieldErrors` của BE (`field` → message) cho react-hook-form; tên trường giữ nguyên. */
export function apiFieldErrors(error: unknown): Record<string, string> {
  return error instanceof ApiError ? (error.fieldErrors ?? {}) : {};
}

/** Mã lỗi khung (mạng, phiên, quyền) — luôn dùng câu FE, không phụ thuộc message BE. */
const FRAMEWORK_CODES = new Set([
  "NETWORK_ERROR",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "AUTHORIZATION_UNAVAILABLE",
  "BACKEND_UNAVAILABLE",
  "CSRF_REJECTED",
]);

/**
 * WF-02 (BE PR #365): lỗi nghiệp vụ 4xx trả `message` tiếng Việt → hiện nguyên văn. `overrides` theo
 * `errorCode` chỉ dùng khi cần câu riêng (vd OPTIMISTIC_LOCK → "đã tải lại"). Lỗi khung / 5xx / không có
 * message dùng câu FE như `apiErrorMessage`.
 */
export function serverErrorMessage(
  error: unknown,
  overrides: Readonly<Record<string, string>> = {},
  fallback = GENERIC_API_ERROR,
): string {
  if (!(error instanceof ApiError)) return fallback;
  if (error.code === "QUOTE_REQUEST_DESIGN_ALREADY_ASKED")
    return quoteRequestConflictMessage(error.details);
  const override = overrides[error.code];
  if (override) return override;
  return serverMessageOf(error) ?? COMMON_API_ERROR_MESSAGES[error.code] ?? fallback;
}

/**
 * The BE's own (Vietnamese) `message` of a 4xx business error, or null when there is none worth showing: framework
 * codes, 5xx, an empty message, or a message that only repeats the code. Callers fall back to their own sentence.
 */
export function serverMessageOf(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  const fromServer =
    error.status >= 400 &&
    error.status < 500 &&
    !FRAMEWORK_CODES.has(error.code) &&
    error.message.trim() !== "" &&
    error.message !== error.code;
  return fromServer ? error.message : null;
}

/**
 * Letters only Vietnamese writes (any letter with a diacritic, and đ). The BE answers a refusal in the caller's language
 * only when it names a bundle key or has no message of its own (`GlobalExceptionHandler.handleBusiness`); most refusals
 * of the quote round (cost sheets, margin policy, plate sets, `NotFoundException`) carry an English sentence of their
 * own, so a message with none of these letters is the BE's English and never reaches the screen.
 */
const VIETNAMESE_LETTER = /[À-ÿĀ-ſƠ-ưẠ-ỹđĐ]/;

export function isVietnameseText(text: string): boolean {
  return VIETNAMESE_LETTER.test(text);
}

/**
 * `serverErrorMessage`, keeping the BE's `message` only when it is Vietnamese. Order: `overrides` (a sentence the screen
 * always says, e.g. "đã tải lại"), the BE's own Vietnamese, `byCode` (the code's sentence when the BE's is English), the
 * common one by code, then `fallback`. For screens of the quote round, whose refusals are often English.
 */
export function localizedServerErrorMessage(
  error: unknown,
  overrides: Readonly<Record<string, string>> = {},
  fallback = GENERIC_API_ERROR,
  byCode: Readonly<Record<string, string>> = {},
): string {
  if (!(error instanceof ApiError)) return fallback;
  if (error.code === "QUOTE_REQUEST_DESIGN_ALREADY_ASKED")
    return quoteRequestConflictMessage(error.details);
  const override = overrides[error.code];
  if (override) return override;
  const own = serverMessageOf(error);
  if (own && isVietnameseText(own)) return own;
  return byCode[error.code] ?? COMMON_API_ERROR_MESSAGES[error.code] ?? fallback;
}

/** A BE field message, or `fallback` when it is the BE's English (a field code with no Vietnamese bundle entry). */
export const localizedFieldMessage = (message: string, fallback: string) =>
  isVietnameseText(message) ? message : fallback;
