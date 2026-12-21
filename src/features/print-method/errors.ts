/** Lỗi BE của cấu hình in → câu tiếng Việt (FE-02 §B1); không hiện message tiếng Anh của BE. */

import {
  PRINT_MATERIAL_ERROR_MESSAGES,
  PRINT_METHOD_ERROR_MESSAGES,
  PRINT_TYPE_ERROR_MESSAGES,
} from "@/constants";

import { apiErrorMessage, isStaleApiError } from "@/lib/api/error-message";

export const printMethodErrorMessage = (error: unknown): string =>
  apiErrorMessage(error, PRINT_METHOD_ERROR_MESSAGES);

/** Phiên bản cũ / không còn → tải lại cách in, người dùng xem lại rồi lưu (không tự gửi lại). */
export const isStalePrintMethodError = (error: unknown): boolean =>
  isStaleApiError(error, ["OPTIMISTIC_LOCK", "PRINT_METHOD_NOT_FOUND"]);

/** Mã trùng / tên trùng → lỗi của đúng ô. */
export const PRINT_METHOD_FIELD_CODES: Readonly<Record<string, "code" | "name">> = {
  PRINT_METHOD_CODE_TAKEN: "code",
  PRINT_METHOD_NAME_TAKEN: "name",
};

export const printTypeErrorMessage = (error: unknown): string =>
  apiErrorMessage(error, PRINT_TYPE_ERROR_MESSAGES);

/** Mã / tên trùng của loại sản phẩm in → lỗi của đúng ô. */
export const PRINT_TYPE_FIELD_CODES: Readonly<Record<string, "code" | "name" | "materials">> = {
  PRINT_PRODUCT_TYPE_CODE_TAKEN: "code",
  PRINT_PRODUCT_TYPE_NAME_TAKEN: "name",
  PRINT_PRODUCT_TYPE_MATERIAL_TAKEN: "materials",
};

export const printMaterialErrorMessage = (error: unknown): string =>
  apiErrorMessage(error, PRINT_MATERIAL_ERROR_MESSAGES);

/** Mã / tên trùng của chất liệu → lỗi của đúng ô. */
export const PRINT_MATERIAL_FIELD_CODES: Readonly<Record<string, "code" | "name">> = {
  PRINT_MATERIAL_CODE_TAKEN: "code",
  PRINT_MATERIAL_NAME_TAKEN: "name",
};
