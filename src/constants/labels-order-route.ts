/**
 * Phương án đã khoá của đơn (QUYET-DINH 18/12 bước 7, HOP-DONG-API 18/12 §8.1): đơn từ yêu cầu xin giá buộc theo kho xuất
 * và xưởng in Điều phối đã khoá — chỉ đọc. Đổi phương án là ngoại lệ (bước 8): Điều phối gửi yêu cầu đổi.
 *
 * Mã quyền và đường dẫn màn "Đổi phương án" thuộc phần nối chung (lane C sẽ đưa vào `permissions.ts` / `routes.ts`); đặt
 * tạm ở đây để màn đơn không gõ chuỗi trần.
 */

/** HOP-DONG-API §11: `production-route-changes:CREATE` — Điều phối xin đổi phương án. */
export const ORDER_ROUTE_CHANGE_PERMISSIONS = {
  create: "production-route-changes:CREATE",
} as const;

/** HOP-DONG-API §11: trang của resource `production-route-changes` — mở theo yêu cầu xin giá. */
export const ORDER_ROUTE_CHANGE_LINK = (pricingRequestId: string) =>
  `/admin/production/route-changes?pricingRequestId=${encodeURIComponent(pricingRequestId)}`;

export const ORDER_ROUTE_LABELS = {
  title: "Phương án đã khóa",
  warehouse: "Kho xuất",
  request: "Yêu cầu",
  producers: "Xưởng in",
  lockedAt: (when: string) => `Khóa ${when}`,
  noWarehouse: "Chưa có kho",
  askChange: "Xin đổi phương án",
  changeOpen: "Đang xin đổi",
  loading: "Đang tải phương án…",
  failed: "Không tải được phương án.",
} as const;
