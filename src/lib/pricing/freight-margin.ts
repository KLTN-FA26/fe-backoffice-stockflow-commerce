/**
 * Phép trừ dùng chung của "lãi / lỗ vận chuyển" (báo cáo kỳ và thẻ của đơn). BE `OrderFreightMarginResponse` chỉ trả
 * `margin` = thu khách − ngân sách xe (ước tính + dự phòng); "thu − chi phí xe ước tính" là hai số BE trả trừ nhau.
 */

/** Thu khách − chi phí xe ước tính lúc gửi báo giá; null khi thiếu một trong hai số. */
export function chargedLessCost(row: {
  shippingFeeCharged: number | null;
  vehicleCost: number | null;
}): number | null {
  if (row.shippingFeeCharged === null || row.vehicleCost === null) return null;
  return row.shippingFeeCharged - row.vehicleCost;
}
