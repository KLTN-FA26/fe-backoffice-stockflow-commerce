/**
 * Nhãn, thông báo và lỗi của màn Thương hiệu (BE `ProductTaxonomyController`).
 * Tách khỏi `labels.ts` cho gọn; `UI_LABELS.taxonomy` / `TOAST_MESSAGES.taxonomy` trỏ về đây.
 */

import { TAXONOMY_LIMITS } from "./numbers";
import { PAGE_SIZE } from "./table";

export const TAXONOMY_UI_LABELS = {
  pageTitle: "Thương hiệu",
  pageSubtitle:
    "Dữ liệu tham chiếu để phân loại sản phẩm. Không xoá được — ngưng dùng để ẩn khỏi form sản phẩm.",
  createBrand: "Tạo thương hiệu",
  brandTitle: "Thương hiệu",
  codeHint: "Chữ, số, '_' hoặc '-'; tự in hoa. Không đổi được sau khi tạo.",
  lockedHint: "Mã không đổi được sau khi tạo.",
  readOnlyHint: "Bạn chỉ có quyền xem thông tin này.",
  staleTitle: "Dữ liệu đã thay đổi",
  brandNoun: "thương hiệu",
  viewRow: "Xem",
  activeHint: "Bỏ chọn để ngưng dùng — sản phẩm mới không chọn được nữa, sản phẩm cũ giữ nguyên.",
  brandSearchPlaceholder: "Tìm theo mã hoặc tên thương hiệu",
  listTruncated: `Danh sách quá dài — chỉ hiện ${PAGE_SIZE.masterData * TAXONOMY_LIMITS.maxLookupPages} bản ghi đầu, hãy tìm hoặc lọc để thu hẹp.`,
  allStatuses: "Tất cả",
  active: "Đang dùng",
  inactive: "Ngừng dùng",
  field: {
    code: "Mã",
    name: "Tên",
    slug: "Slug",
    logo: "Logo",
    logoUrl: "URL logo",
    active: "Trạng thái",
  },
  brandEmptyTitle: "Chưa có thương hiệu",
  brandEmptyDescription: "Tạo thương hiệu đầu tiên để gắn cho sản phẩm.",
  noMatchTitle: "Không tìm thấy kết quả",
  noMatchDescription: "Thử từ khoá khác hoặc bỏ bộ lọc.",
  clearFilters: "Bỏ bộ lọc",
} as const;

export const TAXONOMY_TOAST_MESSAGES = {
  brandCreated: "Đã tạo thương hiệu",
  brandUpdated: "Đã cập nhật thương hiệu",
} as const;

/**
 * BE `errorCode` của thương hiệu (`ProductTaxonomyService`) → câu tiếng Việt.
 * Message BE là tiếng Anh, có UUID — không hiển thị thô.
 */
export const TAXONOMY_ERROR_MESSAGES = {
  // Trùng mã HOẶC trùng slug sinh từ mã (vd A_B và A-B cùng slug a-b) — uk_*_code / uk_*_slug
  BRAND_CODE_ALREADY_EXISTS: "Mã đã được dùng (hoặc trùng slug với mã khác, vd A_B và A-B).",
  BRAND_NOT_FOUND: "Thương hiệu không còn tồn tại — danh sách đã được tải lại.",
  // PUT của BE không nhận version (ghi đè cả bản) — không cho lưu lại trên dữ liệu cũ
  OPTIMISTIC_LOCK:
    "Thông tin vừa được người khác sửa. Danh sách đã được tải lại — hãy mở lại để sửa trên bản mới nhất.",
  LOAD_FAILED: "Không tải được danh sách. Vui lòng thử lại.",
  UNSUPPORTED_PARAMETER: "Bộ lọc hoặc sắp xếp không được hỗ trợ.",
  VALIDATION_FAILED: "Dữ liệu chưa hợp lệ.",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
  NETWORK_ERROR: "Không kết nối được máy chủ",
  generic: "Không thực hiện được thao tác. Vui lòng thử lại.",
} as const;
