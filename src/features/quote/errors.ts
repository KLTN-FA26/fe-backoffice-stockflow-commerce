/**
 * Lỗi báo giá (plan WF-02 A7). BE trả `message` tiếng Việt → hiển thị nguyên văn; map ở đây chỉ để
 * đổi hành vi (tải lại khi dữ liệu cũ). Đã bỏ các mã BE không còn: DESIGN_SAMPLE_NOT_APPROVED,
 * PAYMENT_TERM_NOT_ALLOWED, ORDER_NOT_QUOTED.
 */

import { QUOTE_FREIGHT_ERROR_MESSAGES } from "@/constants/labels-quote-shipping";
import { ApiError } from "@/lib/api/error";
import { GENERIC_API_ERROR, serverErrorMessage } from "@/lib/api/error-message";
import { salesOwnerErrorMessage } from "@/lib/references/sales-owner-access";

import { purchasabilityReason } from "./purchasability";

export const QUOTE_ERROR_OVERRIDES: Readonly<Record<string, string>> = {
  OPTIMISTIC_LOCK: "Dữ liệu vừa thay đổi, đã tải lại.",
};

/** Khoá lạc quan khi LƯU trong form sửa: form có nút "Tải lại theo bản mới", các thao tác ở trang chi tiết thì không có. */
export const QUOTE_EDIT_LOCK_MESSAGE =
  "Báo giá vừa được người khác sửa — bấm 'Tải lại theo bản mới' rồi sửa lại.";

/**
 * Câu dự phòng theo mã khi BE không kèm câu tiếng Việt (14 BR-10, 13 BR-04 sửa ngày 2026-11-26) — BE có câu thì hiện câu
 * của BE.
 */
/**
 * F3 (BE-API flow-audit-2026-12-03): giá một thùng không chia hết cho số cái / thùng — BE 400 kèm dòng và hai giá gần nhất
 * chia hết.
 */
export const QUOTE_CARTON_PRICE_NOT_DIVISIBLE = "QUOTE_CARTON_PRICE_NOT_DIVISIBLE";

export const QUOTE_ERROR_FALLBACKS: Readonly<Record<string, string>> = {
  [QUOTE_CARTON_PRICE_NOT_DIVISIBLE]: "Giá một thùng phải chia hết cho số cái / thùng.",
  QUOTE_PRICE_REVIEW_PENDING: "Báo giá đang chờ duyệt giá; rút lại để sửa.",
  QUOTE_PRICE_REVIEW_NOT_PENDING: "Báo giá không còn chờ duyệt giá — đã tải lại.",
  QUOTE_PRICE_REVIEW_SELF: "Giá phải do người khác với người gửi duyệt phê duyệt.",
  STANDARD_PRICE_NOT_FOUND: "Quy cách này chưa có giá chuẩn.",
  STANDARD_PRICE_VARIANT_REQUIRED:
    "Giá chuẩn đặt cho quy cách của danh mục, không đặt cho SKU riêng của khách.",
  // Phí vận chuyển theo ngân sách xe (HOP-DONG-API shipping-fee-2026-12-01 §3.1): chín mã mới của báo giá.
  ...QUOTE_FREIGHT_ERROR_MESSAGES,
};

/**
 * `ownerName`: người phụ trách màn đang biết — để câu BR-S12 (409 CUSTOMER_OWNED_BY_OTHER_SALES) nêu đúng tên dù BE không
 * gửi kèm.
 */
export function quoteErrorMessage(error: unknown, ownerName?: string | null): string {
  const owned = salesOwnerErrorMessage(error, ownerName);
  if (owned) return owned;
  const fallback = error instanceof ApiError ? QUOTE_ERROR_FALLBACKS[error.code] : undefined;
  const message = serverErrorMessage(error, QUOTE_ERROR_OVERRIDES, fallback ?? GENERIC_API_ERROR);
  return error instanceof ApiError && error.code === "SKU_NOT_SELLABLE"
    ? `${message}${unsellableLines(error)}`
    : message;
}

/**
 * `SKU_NOT_SELLABLE` (BE `QuoteService.requireActiveSkus`): câu chung của BE không nói vì sao; mỗi dòng bị từ chối là một
 * `fieldErrors` (`lines[i].sku`, `code` = `Purchasability`) → nối lý do từng dòng. Quy cách gốc bị khoá (BE #492) thì
 * nói thêm cách gỡ: mở lại quy cách gốc là SKU bán lại được.
 */
function unsellableLines(error: ApiError): string {
  const lines = (error.fieldErrorList ?? []).filter(
    (item) => /^lines\[\d+\]\.sku$/.test(item.field) && purchasabilityReason(item.code),
  );
  if (lines.length === 0) return "";
  const parts = lines.map(
    (item) => `${item.message.replace(/[.\s]+$/, "")}: ${purchasabilityReason(item.code)}.`,
  );
  const blank = lines.some((item) => item.code === "SOURCE_VARIANT_NOT_ACTIVE")
    ? " Quy cách gốc được kích hoạt lại thì SKU riêng bán lại được."
    : "";
  return ` ${parts.join(" ")}${blank}`;
}

/**
 * Lỗi do dữ liệu đã cũ / đổi trạng thái → tải lại báo giá, không tự gửi lại. Gồm hai mã duyệt giá (14 BR-10): báo giá
 * vừa được gửi duyệt / vừa được duyệt, từ chối hay rút lại ở nơi khác.
 */
export const QUOTE_STALE_CODES = [
  "INVALID_QUOTE_TRANSITION",
  "QUOTE_EXPIRED",
  "QUOTE_PRICE_REVIEW_PENDING",
  "QUOTE_PRICE_REVIEW_NOT_PENDING",
] as const;

/**
 * Gửi bị từ chối vì báo giá còn thiếu phần của phí vận chuyển (VC-7, VC-9, VC-2; HOP-DONG-API §3.3 Q5) → về form sửa để
 * chọn địa chỉ / kho, nhập phụ phí. Thiếu ước tính khớp báo giá (`QUOTE_SHIPPING_ESTIMATE_STALE`) thì ở lại trang: thẻ
 * ngân sách có nút ước tính.
 */
export const QUOTE_FREIGHT_EDIT_CODES = [
  "QUOTE_DELIVERY_ADDRESS_REQUIRED",
  "QUOTE_DELIVERY_ADDRESS_INCOMPLETE",
  "QUOTE_ORIGIN_WAREHOUSE_REQUIRED",
  "QUOTE_ORIGIN_WAREHOUSE_INACTIVE",
  "QUOTE_SHIPPING_SURCHARGE_MISSING",
] as const;

/** Lỗi gửi báo giá khi phí khuôn / giá dòng còn thiếu → đưa con trỏ về ô phí (plan §4). */
export const QUOTE_PRICE_MISSING_CODES = ["QUOTE_PLATE_FEE_MISSING", "QUOTE_NOT_PRICED"] as const;

export function isQuoteErrorCode(error: unknown, codes: readonly string[]): boolean {
  return error instanceof ApiError && codes.includes(error.code);
}
