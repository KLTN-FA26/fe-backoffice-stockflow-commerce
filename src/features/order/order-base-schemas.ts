import { z } from "zod";

import {
  ORDER_BALANCE_POLICIES,
  ORDER_DELIVERY_FAILURE_REASONS,
  ORDER_HOLD_REASONS,
  ORDER_SHIPMENT_STATUSES,
} from "@/constants/labels-order";
import {
  ORDER_PAYMENT_STATUS_UNKNOWN,
  ORDER_PAYMENT_STATUSES,
  ORDER_PAYMENT_TERMS,
} from "@/constants/orders";
import { BACKEND_ORDER_STATUSES, ORDER_STATUS_UNKNOWN } from "@/constants/statuses";

/* ── DTO (BE wire) ───────────────────────────────────────────────────── */

/**
 * BE `OrderResponse.currency` — mã ISO 4217 bất kỳ (không chỉ VND/USD). Chỉ kiểm định dạng
 * để một mã lạ không làm hỏng cả trang danh sách; hiển thị qua `formatMoney`.
 */
export const currencyCode = z.string().regex(/^[A-Z]{3}$/, "Mã tiền tệ không hợp lệ");

/**
 * Enum BE dễ mở rộng (cùng tinh thần `deliveryStatus` của PO): chuỗi ngoài `values` → `fallback`
 * thay vì làm hỏng cả response. Khác `.catch()`: chỉ nhận CHUỖI — vắng key / null / sai kiểu ở
 * field bắt buộc vẫn fail (đó là bug hợp đồng, không phải giá trị mới). Field cho phép null thì
 * nối `.nullish()`.
 */
export function tolerantEnum<const T extends readonly [string, ...string[]], const F>(
  values: T,
  fallback: F,
) {
  return z.union([z.enum(values), z.string().transform((): F => fallback)]);
}

/**
 * BE `order/api/OrderStatus.java` — đúng 21 giá trị (BE PR #133: bỏ IN_FULFILMENT / PAID, thêm PICKING,
 * PACKED, PARTIALLY_FULFILLED, DELIVERY_FAILED, RETURN_REQUESTED, REFUNDED, PARTIALLY_REFUNDED, CLOSED; hợp đồng
 * bán (docs 17 §5.1) thêm PENDING_CONTRACT và AWAITING_STOCK). `IN_PRODUCTION` còn trong enum BE (lịch sử cũ).
 * Đây là tập giá trị ĐƯỢC GỬI lên BE (lọc `status=`) — không bao giờ chứa `UNKNOWN`.
 */
export { BACKEND_ORDER_STATUSES } from "@/constants/statuses";

/**
 * Trạng thái đọc từ BE: mã đã biết, hoặc `UNKNOWN` cho chuỗi lạ — trạng thái BE thêm sau, hoặc mã đã
 * bị bỏ (IN_FULFILMENT / PAID) mà BE cũ còn trả. Thiếu / null / không phải chuỗi → parse fail.
 */
export const orderStatusDtoSchema = tolerantEnum(BACKEND_ORDER_STATUSES, ORDER_STATUS_UNKNOWN);

/** BE `HoldReason` — lý do lạ → `UNKNOWN` (không cho gỡ giữ, xem lifecycle). */
export const orderHoldReasonDtoSchema = tolerantEnum(ORDER_HOLD_REASONS, ORDER_STATUS_UNKNOWN);

/** BE `DeliveryFailureReason` — lý do lạ → `UNKNOWN`. */
export const orderDeliveryFailureReasonDtoSchema = tolerantEnum(
  ORDER_DELIVERY_FAILURE_REASONS,
  ORDER_STATUS_UNKNOWN,
);

/** BE `OrderShipmentStatus` — trạng thái lô lạ → `UNKNOWN`. */
export const orderShipmentStatusDtoSchema = tolerantEnum(
  ORDER_SHIPMENT_STATUSES,
  ORDER_STATUS_UNKNOWN,
);

/** BE `PaymentStatus` — giá trị lạ → `UNKNOWN` (hiển thị "Không rõ"). */
export const orderPaymentStatusDtoSchema = tolerantEnum(
  ORDER_PAYMENT_STATUSES,
  ORDER_PAYMENT_STATUS_UNKNOWN,
);

/** BE `PaymentTerm` — phương thức lạ → null ("chưa rõ phương thức"), KHÔNG thành lựa chọn mới. */
export const orderPaymentTermDtoSchema = tolerantEnum(ORDER_PAYMENT_TERMS, null);

/**
 * BE `BalancePolicy` — cách thu phần còn lại của đơn cọc (BE PR #150: thêm ON_CREDIT). Tolerant: giá trị
 * lạ → "UNKNOWN" (hiện "Không rõ"), không làm hỏng cả trang.
 */
export const orderBalancePolicyDtoSchema = z
  .enum([...ORDER_BALANCE_POLICIES, "UNKNOWN"])
  .catch("UNKNOWN");

/**
 * Field có thể null dùng `.nullish()` (cho phép vắng key): BE bật Jackson
 * `default-property-inclusion: non_null` (application.yml) nên field null bị BỎ HẲN khỏi JSON
 * (vd đơn guest không có key `customerId`). Chỉ cho null mà bắt buộc có key → parse fail.
 */

/** BE `OrderResponse.Address` — mọi field có thể vắng (đơn guest/địa chỉ thiếu). */
export const orderAddressDtoSchema = z.object({
  recipientName: z.string().nullish(),
  phone: z.string().nullish(),
  line1: z.string().nullish(),
  line2: z.string().nullish(),
  wardCode: z.string().nullish(),
  wardName: z.string().nullish(),
  provinceCode: z.string().nullish(),
  provinceName: z.string().nullish(),
  countryCode: z.string().nullish(),
  postalCode: z.string().nullish(),
});
