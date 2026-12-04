/**
 * Lỗi BE của listing TMĐT → câu tiếng Việt. `CONFLICT` của BE dùng cho nhiều luật (revision lệch, sản phẩm
 * đã ngừng, slug đã cố định sau khi từng lên sàn) nên câu nêu cả ba.
 */
import { ApiError } from "@/lib/api/error";

const CODE_MESSAGE: Record<string, string> = {
  CATALOG_SLUG_EXISTS: "Đường dẫn này đã được quy cách khác dùng. Hãy chọn đường dẫn khác.",
  // BE ProductPublicationAdapter.publishVariant (kltn-docs 13 BR-19): quy cách cần ảnh riêng đã xuất bản.
  PRODUCT_GALLERY_REQUIRED:
    "Quy cách chưa có ảnh nào được xuất bản. Hãy tải lên và xuất bản ít nhất một ảnh của quy cách này rồi đánh dấu lên sàn.",
  // BE ProductVariantService.publishVariant (13 BR-19, chốt lại 2026-12-04): sản phẩm lên sàn trước.
  PRODUCT_NOT_PUBLISHED:
    "Sản phẩm chưa xuất bản. Hãy xuất bản sản phẩm trước rồi mới đánh dấu quy cách lên sàn.",
  PRODUCT_NOT_FOUND: "Không tìm thấy sản phẩm.",
  VALIDATION_FAILED: "Dữ liệu chưa hợp lệ: kiểm tra đường dẫn hoặc mô tả SEO.",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
};

export function listingErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return "Không thực hiện được thao tác. Vui lòng thử lại.";
  if (error.code === "CONFLICT") {
    return "Không lưu được: dữ liệu vừa được người khác sửa, quy cách đã ngừng dùng, hoặc đường dẫn không đổi được vì quy cách từng lên sàn. Dữ liệu đã được tải lại.";
  }
  const known = CODE_MESSAGE[error.code];
  if (known) return known;
  if (error.status === 403) return CODE_MESSAGE.FORBIDDEN ?? "";
  return "Không thực hiện được thao tác. Vui lòng thử lại.";
}
