/**
 * Lỗi BE của biến thể / ảnh → câu tiếng Việt. Không lộ message tiếng Anh của BE.
 * `INVALID_VARIANT_TRANSITION` dùng cho nhiều luật khác nhau, nên câu tuỳ thao tác (`context`).
 */
import { ApiError } from "@/lib/api/error";

/**
 * `publish` là xuất bản ẢNH (giữ tên cũ cho thư viện ảnh); xuất bản / ngừng xuất bản QUY CÁCH là
 * `publish-variant` / `unpublish` (docs 01 §5.1, chốt lại 2026-12-04, vòng đời mới).
 */
export type VariantErrorContext =
  "publish-variant" | "unpublish" | "obsolete" | "save" | "upload" | "publish" | "media" | "load";

const TRANSITION_MESSAGE: Partial<Record<VariantErrorContext, string>> = {
  "publish-variant": "Chỉ xuất bản được quy cách đang ở Nháp hoặc Ngừng xuất bản.",
  unpublish: "Chỉ ngừng xuất bản được quy cách đang xuất bản.",
  obsolete:
    "Không ngừng dùng được biến thể này. Biến thể mặc định không ngừng riêng — hãy ngừng kinh doanh sản phẩm.",
  save: "Mã SKU chỉ đổi được khi biến thể còn Nháp.",
  upload: "Biến thể đã ngừng dùng không nhận ảnh mới.",
};

const CODE_MESSAGE: Record<string, string> = {
  VARIANT_SKU_ALREADY_EXISTS:
    "Mã SKU hoặc tổ hợp thuộc tính này đã có ở một biến thể khác của sản phẩm.",
  VARIANT_OPTIONS_INVALID:
    "Tuỳ chọn không hợp lệ: cần chọn đúng một giá trị còn dùng cho mỗi thuộc tính của sản phẩm.",
  VARIANT_MATRIX_TOO_LARGE: "Quá nhiều biến thể cho một lần tạo.",
  VARIANT_NOT_FOUND: "Không tìm thấy biến thể — có thể đã bị đổi. Dữ liệu đã được tải lại.",
  PRODUCT_NOT_FOUND: "Không tìm thấy sản phẩm.",
  MEDIA_NOT_FOUND: "Không tìm thấy ảnh — có thể đã bị xoá. Dữ liệu đã được tải lại.",
  OPTIMISTIC_LOCK: "Thông tin vừa được người khác sửa. Dữ liệu đã được tải lại, hãy nhập lại.",
  // BE `ProductVariantService.publishVariant` (docs 01 §5.1, chốt lại 2026-12-04): sản phẩm lên sàn trước
  PRODUCT_NOT_PUBLISHED:
    "Sản phẩm chưa xuất bản — hãy xuất bản sản phẩm trước rồi mới xuất bản quy cách.",
  // Quy cách cần ≥ 1 ảnh riêng đã xuất bản (13 BR-19)
  PRODUCT_GALLERY_REQUIRED:
    "Quy cách chưa có ảnh riêng nào được xuất bản. Hãy tải lên và xuất bản ít nhất một ảnh của quy cách này.",
  PAYLOAD_TOO_LARGE: "Ảnh quá lớn (tối đa 25 megapixel và giới hạn dung lượng của hệ thống).",
  UNSUPPORTED_MEDIA_TYPE: "Định dạng ảnh không được hỗ trợ.",
  STORAGE_ERROR: "Kho ảnh tạm thời không phản hồi. Vui lòng thử lại sau.",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
  VALIDATION_FAILED: "Dữ liệu chưa hợp lệ.",
  // BE `ProductVariantService.requireChangeable`: sản phẩm đã ngừng kinh doanh
  INVALID_PRODUCT_STATUS_TRANSITION:
    "Sản phẩm đã ngừng kinh doanh nên không sửa được quy cách. Dữ liệu đã được tải lại.",
  // BE `ProductMediaService`: cùng khoá idempotency nhưng nội dung khác
  IDEMPOTENCY_KEY_REUSED: "Yêu cầu tải ảnh bị trùng — hãy tải lại trang rồi thử lại.",
};

const CONFLICT_MESSAGE: Partial<Record<VariantErrorContext, string>> = {
  publish: "Chỉ xuất bản được ảnh đã tải lên và đã tạo bản hiển thị — hãy tải lại ảnh đó.",
};

export function variantErrorMessage(error: unknown, context: VariantErrorContext): string {
  if (!(error instanceof ApiError)) return "Không thực hiện được thao tác. Vui lòng thử lại.";
  if (error.code === "INVALID_VARIANT_TRANSITION") {
    return TRANSITION_MESSAGE[context] ?? "Biến thể đã đổi trạng thái. Dữ liệu đã được tải lại.";
  }
  if (error.code === "CONFLICT" && CONFLICT_MESSAGE[context]) return CONFLICT_MESSAGE[context];
  const known = CODE_MESSAGE[error.code];
  if (known) {
    const field = Object.keys(error.fieldErrors ?? {})[0];
    return error.code === "VALIDATION_FAILED" && field ? `${known} (${field})` : known;
  }
  if (error.status === 403) return CODE_MESSAGE.FORBIDDEN ?? "";
  if (error.status === 413) return CODE_MESSAGE.PAYLOAD_TOO_LARGE ?? "";
  if (error.status === 415) return CODE_MESSAGE.UNSUPPORTED_MEDIA_TYPE ?? "";
  return "Không thực hiện được thao tác. Vui lòng thử lại.";
}

/**
 * Mã mà câu ở trên nói "Dữ liệu đã được tải lại" (hoặc cho thấy trạng thái trên màn đã cũ): BE
 * `ProductVariantService.requireVariant` (VARIANT_NOT_FOUND), `ProductMediaService.requireMedia`
 * (MEDIA_NOT_FOUND), `VariantStatus` / `requireAcceptsImages` (INVALID_VARIANT_TRANSITION),
 * `GlobalExceptionHandler.handleOptimisticLock` (OPTIMISTIC_LOCK, ghi đồng thời). Mutation biến thể /
 * ảnh bọc `withStaleRefetch` theo hàm này để câu đó là thật.
 */
const STALE_CODES = new Set([
  "OPTIMISTIC_LOCK",
  "VARIANT_NOT_FOUND",
  "MEDIA_NOT_FOUND",
  "INVALID_VARIANT_TRANSITION",
]);

export function isStaleVariantError(error: unknown): boolean {
  return error instanceof ApiError && STALE_CODES.has(error.code);
}
