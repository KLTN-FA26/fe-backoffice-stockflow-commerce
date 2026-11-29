import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";

export const CUSTOMER_COPY: LoadErrorCopy = {
  pageTitle: "Khách hàng",
  notFoundTitle: "Không tìm thấy khách hàng",
  notFoundDescription: "Khách hàng không tồn tại hoặc đường dẫn không hợp lệ.",
  forbiddenDescription:
    "Tài khoản của bạn chưa được cấp quyền xem khách hàng (chỉ Sales / Quản trị TMĐT).",
  noReadDescription:
    "Bạn được mở trang nhưng chưa có quyền xem dữ liệu khách hàng. Liên hệ quản trị để được cấp.",
};

/**
 * Phạm vi danh sách khách (HOP-DONG-API-1 §C-K K-1, §E4; QUYET-DINH B4): "Khách của tôi" = khách đang phụ trách hoặc đang
 * lo thay hôm nay (`responsibleToMe`), "Đang lo thay" = chỉ khách lo thay (`coveredByMe`), "Tất cả" = không lọc.
 */
export const CUSTOMER_SCOPE_LABELS = {
  group: "Phạm vi khách",
  responsible: "Khách của tôi",
  covered: "Đang lo thay",
  all: "Tất cả",
  unassigned: "Chưa có Sale phụ trách",
} as const;
