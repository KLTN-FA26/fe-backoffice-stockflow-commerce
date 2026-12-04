import { z } from "zod";

import { ORDER_HOLD_REASONS } from "@/constants/labels-order";
import { ORDER_PAYMENT_TERMS } from "@/constants/orders";
import { ORDER_READ_STATUSES, ORDER_STATUS_UNKNOWN } from "@/constants/statuses";

import {
  openOrderSupplementSchema,
  orderAmendmentSchema,
} from "@/lib/domain/order-amendment-schema";
import { omittedOrNull } from "@/lib/validation/primitives";

import { orderDeliveryModeDtoSchema } from "./delivery-mode-schemas";
import { orderDeliveryFailureReasonSchema } from "./model-parts-schemas";
import {
  orderCancellationSchema,
  orderFeeSchema,
  orderLineSchema,
  orderShipmentSchema,
  settlementReadinessSchema,
} from "./model-parts-schemas";
import { releaseReadinessSchema } from "./release-readiness-schemas";
import { currencyCode, orderBalancePolicyDtoSchema } from "./schemas";

export {
  orderLineSchema,
  orderShipmentSchema,
  settlementReadinessSchema,
  orderFeeSchema,
  orderCancellationSchema,
} from "./model-parts-schemas";

/**
 * Kiểu UI đọc. Người nhận lấy từ `shippingAddress`, fallback `contact*`.
 * BE không trả subtotal/phí ship/thuế/giảm giá → UI không hiển thị các field đó (không bịa số).
 * Field BE vắng → null (mảng → []); mapper không tự tính số tiền nào.
 */
export const orderSchema = z.object({
  orderId: z.string(),
  orderNumber: z.string(),
  customerId: z.string().nullable(),
  /** Tên khách BE kèm sẵn (BE-15); null khi BE không trả (khách tự xem đơn, đơn trả từ thao tác). */
  customerName: z.string().nullable(),
  customerCode: z.string().nullable(),
  /** R5-7: báo giá nguồn của đơn; vắng khi BE chưa trả / đơn không từ báo giá. */
  amendments: z.array(orderAmendmentSchema).optional(),
  signingInstallmentsPaid: omittedOrNull(z.boolean()).optional(),
  openSupplement: openOrderSupplementSchema.nullish(),
  sourceQuoteId: z.string().nullish(),
  sourceQuoteNumber: z.string().nullish(),
  status: z.enum(ORDER_READ_STATUSES),
  /** null khi người đọc không xem tiền của đơn (Kho, Điều phối SX). */
  totalAmount: z.number().nullable(),
  currency: currencyCode,
  placedAt: z.string(),
  recipientName: z.string(),
  recipientPhone: z.string(),
  contactEmail: z.string().nullable(),
  /** Địa chỉ giao đã ghép sẵn (line1, line2, phường/xã, tỉnh); null khi BE không có. */
  shippingAddressText: z.string().nullable(),
  lines: z.array(orderLineSchema),
  // Thanh toán / release / huỷ (SCRUM-423/427/460)
  // Đã thu / trạng thái thanh toán BE bỏ khỏi đơn (4B-10) — đọc từ `GET /installments/orders/{id}` (WF-05 BO-08)
  paymentTerm: z.enum(ORDER_PAYMENT_TERMS).nullable(),
  /** Số ngày trả sau khi giao (đơn CREDIT, hoặc đơn cọc ON_CREDIT); null nếu khác. */
  creditTermDays: z.number().int().nullable(),
  /** null khi đơn không cọc (hoặc dòng danh sách không mang field này). */
  balancePolicy: orderBalancePolicyDtoSchema.nullable(),
  warehouseId: z.string().nullable(),
  /** Issue #286: mã + tên kho xuất, null khi BE chưa gửi. */
  warehouseCode: z.string().nullable(),
  warehouseName: z.string().nullable(),
  /**
   * Audit bo-17: tiền của các đợt trên dòng danh sách. null = chưa có hợp đồng (chưa có đợt); `undefined` = BE chưa trả
   * field (bản trước PR #497) — danh sách ẩn hẳn cột khi cả trang không có.
   */
  paidAmount: z.number().nullish(),
  outstandingAmount: z.number().nullish(),
  overdueAmount: z.number().nullish(),
  /** L1: kho Sale đã chọn — "Kho xuất" ở đầu trang; vắng khi chưa chọn / BE cũ. */
  shippingWarehouseId: z.string().nullish(),
  shippingWarehouseCode: z.string().nullish(),
  shippingWarehouseName: z.string().nullish(),
  /** L2: kho xuất kho được lúc này không; vắng (BE cũ, danh sách) → màn giữ cách gate cũ. */
  releaseReadiness: releaseReadinessSchema.nullish(),
  /** D50: công ty chịu một khoản phí của đơn (dòng danh sách). */
  feeBorneByCompany: z.boolean(),
  releasedAt: z.string().nullable(),
  cancellation: orderCancellationSchema.nullable(),
  // Vòng đời (BE PR #133)
  /** Staff: lý do đang giữ; null khi đơn không ON_HOLD. */
  holdReason: z.enum([...ORDER_HOLD_REASONS, ORDER_STATUS_UNKNOWN]).nullable(),
  holdReasonPublic: z.string().nullable(),
  /** Trạng thái FE đơn quay về khi gỡ giữ; null với giữ công nợ. */
  statusBeforeHold: z.enum(ORDER_READ_STATUSES).nullable(),
  holdNote: z.string().nullable(),
  packedAt: z.string().nullable(),
  /** Mốc thùng giao đầu tiên được dán nhãn; có rồi thì đơn không huỷ, không đổi địa chỉ giao (docs 08 BR-04). */
  firstLabeledAt: z.string().nullable(),
  /** Thùng đầu tiên đã quét lên xe — từ đó ẩn huỷ / đổi địa chỉ giao (BE `loadingStarted`). */
  loadingStarted: z.boolean(),
  shippedAt: z.string().nullable(),
  deliveredAt: z.string().nullable(),
  deliveryFailureReason: orderDeliveryFailureReasonSchema.nullable(),
  completedAt: z.string().nullable(),
  closedAt: z.string().nullable(),
  /** F-1: lúc tiền hoàn đã chi xong; null khi BE chưa trả / chưa hoàn. */
  refundedAt: z.string().nullable(),
  /** F-1: khối điều kiện hoàn tất / đóng của BE; null khi BE không trả (chưa giao gì, dòng danh sách, BE cũ). */
  settlementReadiness: settlementReadinessSchema.nullable(),
  /**
   * WF-05 Q-12 (BE 6bbfa15b `OrderResponse.version`): phiên bản khoá lạc quan của đơn — gửi lại làm `version` khi đóng
   * phần thất lạc (409 OPTIMISTIC_LOCK khi đơn đã đổi). null khi BE không trả (cổng khách, BE cũ).
   */
  version: z.number().int().nullable(),
  effectiveTotal: z.number().nullable(),
  amountDueBeforeHandover: z.number().nullable(),
  /** 4B-3: tổng trước thuế / VAT; null khi BE không trả (dòng danh sách, đơn cũ). */
  netAmount: z.number().nullable(),
  taxAmount: z.number().nullable(),
  /** Rỗng khi BE không trả `fees`. */
  fees: z.array(orderFeeSchema),
  /** Rỗng khi BE không trả `shipments` (đơn chưa chia lô). */
  shipments: z.array(orderShipmentSchema),
  /** null = BE không trả (dòng danh sách) — màn chi tiết không đoán, ẩn điều khiển. */
  allowPartialShipment: z.boolean().nullable(),
  printLinesReady: z.boolean().nullable(),
  /** null = BE không trả (dòng danh sách) — màn chi tiết không đoán, ẩn điều khiển. */
  deliveryMode: orderDeliveryModeDtoSchema.nullable(),
  /** null = BE không trả; true = không còn đổi được hình thức giao. */
  deliveryModeLocked: z.boolean().nullable(),
  /** Tiền cọc cần có (đơn cọc) và lúc đã nhận; null = vắng (đơn không cọc / chưa nhận). */
  depositRequired: z.number().nullable(),
  depositReceivedAt: z.string().nullable(),
  /** Số dòng in (dòng có thiết kế đã khoá) — BE `Order#printLines`: release dòng in cần mẫu duyệt (BR-PRD-08). */
  printLineCount: z.number().int().nonnegative(),
});
