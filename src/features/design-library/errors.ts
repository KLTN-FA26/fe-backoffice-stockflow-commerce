/** Lỗi của kho mẫu → câu tiếng Việt. BE trả sẵn tiếng Việt cho lỗi nghiệp vụ; chỉ vài mã màn hình nói riêng. */

import { DESIGN_LIBRARY_ERROR_MESSAGES } from "@/constants";

import { isStaleApiError, serverErrorMessage } from "@/lib/api/error-message";

export const libraryErrorMessage = (error: unknown): string =>
  serverErrorMessage(error, DESIGN_LIBRARY_ERROR_MESSAGES);

/** Phiên bản cũ / mẫu không còn → tải lại, người dùng xem lại rồi mới lưu. */
export const isStaleLibraryError = (error: unknown): boolean =>
  isStaleApiError(error, ["DESIGN_LIBRARY_ITEM_NOT_FOUND", "DESIGN_LIBRARY_GROUP_NOT_FOUND"]);

/** Lỗi thuộc về một ô của form thêm / sửa. */
export const LIBRARY_FIELD_CODES: Readonly<Record<string, "name" | "groupId">> = {
  DESIGN_LIBRARY_NAME_TAKEN: "name",
  DESIGN_LIBRARY_GROUP_NOT_FOUND: "groupId",
};
