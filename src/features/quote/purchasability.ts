/**
 * Vì sao SKU của dòng không còn được báo giá / lên đơn (BE `Purchasability`, kltn-docs 01 BR-04) — dùng ở bảng dòng báo
 * giá và câu lỗi `SKU_NOT_SELLABLE` (BE ghi mã lý do vào `fieldErrors[].code` của từng dòng). Mã lạ (BE mới hơn FE)
 * vẫn hiện, bằng câu chung. SOURCE_VARIANT_NOT_ACTIVE (BE #492): SKU riêng vẫn ACTIVE nhưng quy cách gốc bị khoá — mở
 * lại quy cách gốc thì SKU bán lại được, không cần kích hoạt SKU.
 */
const PURCHASABILITY_REASON: Readonly<Record<string, string>> = {
  PRODUCT_INACTIVE: "Sản phẩm đang tạm ngưng",
  PRODUCT_DISCONTINUED: "Sản phẩm đã ngừng kinh doanh",
  PRODUCT_NOT_APPROVED: "Sản phẩm chưa được duyệt",
  VARIANT_NOT_ACTIVE: "SKU đang bị khoá hoặc đã ngừng",
  SOURCE_VARIANT_NOT_ACTIVE: "Quy cách gốc đang bị khoá",
};

/** Câu lý do của dòng; null khi dòng bán được hoặc BE chưa trả (dòng cũ). */
export function purchasabilityReason(value: string | null | undefined): string | null {
  if (!value || value === "PURCHASABLE") return null;
  return PURCHASABILITY_REASON[value] ?? "SKU không còn bán được";
}
