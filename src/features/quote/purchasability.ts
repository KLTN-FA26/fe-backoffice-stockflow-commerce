/**
 * Vì sao SKU của dòng không còn được báo giá / lên đơn (BE `Purchasability`, kltn-docs 01 BR-04, chốt lại 2026-12-04,
 * vòng đời mới) — dùng ở bảng dòng báo giá và câu lỗi `SKU_NOT_SELLABLE` (BE ghi mã lý do vào `fieldErrors[].code` của
 * từng dòng). Mã lạ (BE mới hơn FE) vẫn hiện, bằng câu chung. VARIANT_NOT_PUBLISHED với SKU riêng của khách: SKU vẫn
 * ACTIVE nhưng quy cách gốc chưa xuất bản — xuất bản lại quy cách gốc thì SKU bán lại được, không cần mở SKU.
 */
const PURCHASABILITY_REASON: Readonly<Record<string, string>> = {
  PRODUCT_NOT_PUBLISHED: "Sản phẩm chưa xuất bản hoặc đã ngừng xuất bản",
  PRODUCT_DISCONTINUED: "Sản phẩm đã ngừng kinh doanh",
  VARIANT_NOT_PUBLISHED: "Quy cách (gốc) chưa xuất bản",
  SKU_NOT_ACTIVE: "SKU đang bị khoá hoặc đã ngừng",
};

/** Câu lý do của dòng; null khi dòng bán được hoặc BE chưa trả (dòng cũ). */
export function purchasabilityReason(value: string | null | undefined): string | null {
  if (!value || value === "PURCHASABLE") return null;
  return PURCHASABILITY_REASON[value] ?? "SKU không còn bán được";
}
