import { z } from "zod";

import {
  openOrderSupplementSchema,
  orderAmendmentSchema,
} from "@/lib/domain/order-amendment-schema";
import { omittedOrNull } from "@/lib/validation/primitives";
import { uuid } from "@/lib/validation/primitives";

import { orderReleaseFactsShape } from "./delivery-mode-schemas";
import {
  currencyCode,
  orderAddressDtoSchema,
  orderBalancePolicyDtoSchema,
  orderDeliveryFailureReasonDtoSchema,
  orderHoldReasonDtoSchema,
  orderPaymentTermDtoSchema,
  orderStatusDtoSchema,
} from "./order-base-schemas";
import {
  orderCancellationDtoSchema,
  orderFeeDtoSchema,
  orderLineDtoSchema,
  orderShipmentDtoSchema,
  settlementReadinessDtoSchema,
} from "./order-parts-schemas";
import { releaseReadinessDtoSchema } from "./release-readiness-schemas";

export {
  currencyCode,
  BACKEND_ORDER_STATUSES,
  orderStatusDtoSchema,
  orderHoldReasonDtoSchema,
  orderDeliveryFailureReasonDtoSchema,
  orderShipmentStatusDtoSchema,
  orderPaymentStatusDtoSchema,
  orderPaymentTermDtoSchema,
  orderBalancePolicyDtoSchema,
  orderAddressDtoSchema,
} from "./order-base-schemas";
export {
  orderLineDtoSchema,
  orderShipmentLineDtoSchema,
  orderShipmentDtoSchema,
  settlementReadinessDtoSchema,
  orderFeeDtoSchema,
  orderCancellationDtoSchema,
} from "./order-parts-schemas";

export const orderDtoSchema = z.object({
  amendments: z.array(orderAmendmentSchema).default([]),
  signingInstallmentsPaid: omittedOrNull(z.boolean()).optional(),
  openSupplement: openOrderSupplementSchema.nullish(),
  orderId: z.string(),
  orderNumber: z.string(),
  customerId: z.string().nullish(),
  /** Tên + mã khách BE kèm sẵn ở danh sách / chi tiết đơn nội bộ (BE-15). */
  customerName: z.string().nullish(),
  customerCode: z.string().nullish(),
  /** R5-7 (optional): the quote the order was converted from. */
  sourceQuoteId: z.string().nullish(),
  sourceQuoteNumber: z.string().nullish(),
  status: orderStatusDtoSchema,
  /** null / vắng khi người đọc không xem tiền của đơn (BE: không có payment-installments:READ — Kho, Điều phối SX). */
  totalAmount: z.number().nullish(),
  currency: currencyCode,
  lines: z.array(orderLineDtoSchema),
  placedAt: z.string(),
  createdBy: z.string().nullish(),
  lastModifiedAt: z.string().nullish(),
  lastModifiedBy: z.string().nullish(),
  contactName: z.string().nullish(),
  contactEmail: z.string().nullish(),
  contactPhone: z.string().nullish(),
  shippingAddress: orderAddressDtoSchema.nullish(),
  billingAddress: orderAddressDtoSchema.nullish(),
  // ── Thanh toán / release (SCRUM-423/427/460). Dòng danh sách có thể không mang một số field
  // ("null on list rows that do not carry it") → nullish.
  paymentTerm: orderPaymentTermDtoSchema.nullish(),
  /** Kho xuất — null tới khi release (SCRUM-423). */
  warehouseId: z.string().nullish(),
  /** Mã + tên kho xuất BE kèm cạnh id (issue #286) — người không có quyền đọc kho vẫn thấy tên. */
  warehouseCode: z.string().nullish(),
  warehouseName: z.string().nullish(),
  /** Soát luồng L1: kho Sale đã chọn (`PUT /orders/{id}/shipping-warehouse`) — khác kho đã release ở trên. */
  shippingWarehouseId: z.string().nullish(),
  shippingWarehouseCode: z.string().nullish(),
  shippingWarehouseName: z.string().nullish(),
  /** Soát luồng L2: kho xuất kho được lúc này không (chỉ chi tiết đơn của nhân viên). */
  releaseReadiness: releaseReadinessDtoSchema.nullish(),
  /**
   * Audit bo-17 (BE PR #497): đã thu / còn phải thu / quá hạn của các đợt — chỉ có ở dòng `GET /orders`, cho người đọc
   * được đợt (`payment-installments:READ`). null = đơn chưa có đợt (chưa ký hợp đồng) hoặc không được đọc; vắng = BE cũ.
   */
  paidAmount: z.number().nullish(),
  outstandingAmount: z.number().nullish(),
  overdueAmount: z.number().nullish(),
  /** D50: dòng `GET /orders` — công ty chịu một khoản phí của đơn (huy hiệu + bộ lọc). */
  feeBorneByCompany: z.boolean().nullish(),
  releasedAt: z.string().nullish(),
  creditTermDays: z.number().int().nullish(),
  balancePolicy: orderBalancePolicyDtoSchema.nullish(),
  cancellation: orderCancellationDtoSchema.nullish(),
  // ── Vòng đời (BE PR #133). Field staff (holdReason, statusBeforeHold, holdNote) vắng với khách.
  /** Staff: lý do đang giữ (ON_HOLD); vắng với đơn không bị giữ. */
  holdReason: orderHoldReasonDtoSchema.nullish(),
  /** Lý do giữ khách được đọc (AWAITING_CREDIT_APPROVAL | UNDER_REVIEW). */
  holdReasonPublic: z.string().nullish(),
  /** Staff: trạng thái đơn sẽ quay về khi gỡ giữ; vắng với giữ công nợ. */
  statusBeforeHold: orderStatusDtoSchema.nullish(),
  /** Staff: ghi chú lúc giữ. */
  holdNote: z.string().nullish(),
  packedAt: z.string().nullish(),
  /** Thùng giao đầu tiên được dán nhãn (BE PR #317, WF4 BE-8; docs 08 BR-04): từ đó đơn không huỷ, không đổi địa chỉ giao. */
  firstLabeledAt: z.string().nullish(),
  /** Thùng đầu tiên của đơn đã quét lên xe (BE `loadingStarted`): từ đó đơn không huỷ, không đổi địa chỉ giao (409 ORDER_ALREADY_LOADING). */
  loadingStarted: z.boolean().optional().default(false),
  shippedAt: z.string().nullish(),
  deliveredAt: z.string().nullish(),
  deliveryFailureReason: orderDeliveryFailureReasonDtoSchema.nullish(),
  completedAt: z.string().nullish(),
  closedAt: z.string().nullish(),
  /** WF-05 F-1: lúc tiền hoàn của đơn đã chi xong (mốc đếm ngày đóng của nhánh hoàn tiền). */
  refundedAt: z.string().nullish(),
  /** WF-05 F-1 (BE-34): khối điều kiện hoàn tất / đóng do BE tính; null / vắng trước khi giao gì (hoặc BE cũ). */
  settlementReadiness: settlementReadinessDtoSchema.nullish(),
  /** WF-05 Q-12: phiên bản khoá lạc quan của đơn (danh sách, chi tiết, câu trả của lệnh ghi); vắng ở BE cũ. */
  version: z.number().int().nullish(),
  // ── Tiền của đơn giao một phần. Đã thu / còn nợ / công nợ / COD BE bỏ khỏi đơn (4B-10): đọc từ các đợt (BO-08)
  /** Tổng trừ số đơn vị đã đóng ở đơn giao một phần. */
  effectiveTotal: z.number().nullish(),
  /** Phải trả trước khi hàng rời kho (G3-Q4): > 0 thì bàn giao bị từ chối. */
  amountDueBeforeHandover: z.number().nullish(),
  // ── Thuế + dòng phí (4B-3): totalAmount = netAmount + taxAmount
  /** Tổng trước thuế — hàng + dòng phí. */
  netAmount: z.number().nullish(),
  /** VAT của mọi dòng hàng + dòng phí (0 với đơn không VAT). */
  taxAmount: z.number().nullish(),
  /** Dòng phí: phí khuôn mỗi SKU làm lần đầu, phí vận chuyển. */
  fees: z.array(orderFeeDtoSchema).nullish(),
  /** BE luôn gửi danh sách (rỗng khi chưa chia lô); nullish để dòng danh sách / BE cũ vẫn parse. */
  shipments: z.array(orderShipmentDtoSchema).nullish(),
  /**
   * Sales cho phép giao một phần (PACK-PARTIAL, BE PR #150); mặc định false. Vắng (null) trên dòng
   * danh sách không mang field này.
   */
  allowPartialShipment: z.boolean().nullish(),
  /**
   * Hàng in của đơn đã về bàn đóng gói (không có dòng in, hoặc sản xuất xong). False khi đơn còn đang in,
   * hoặc đã giao hàng có sẵn trước khi sản xuất xong (PACK-EARLY); vắng trên dòng danh sách.
   */
  printLinesReady: z.boolean().nullish(),
  // Hình thức giao + khoá (BE PR #157) và tiền cọc (`depositRequired` / `depositReceivedAt`, BR-PRD-09)
  ...orderReleaseFactsShape,
});

/** BE `PageResponse<OrderResponse>` — trang đánh số từ 0. */
export const orderPageDtoSchema = z.object({
  items: z.array(orderDtoSchema),
  page: z.number().int().nonnegative(),
  size: z.number().int().positive(),
  totalElements: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  hasNext: z.boolean(),
  hasPrevious: z.boolean(),
});

/* ── Tham số lọc `GET /orders` ───────────────────────────────────────── */

/** BE `OrderController#list`: `@RequestParam UUID customerId` — giá trị khác → 400 UNSUPPORTED_PARAMETER. */
export const orderListCustomerIdSchema = uuid("ID khách hàng phải là UUID hợp lệ.");

export function isValidOrderCustomerId(value: string): boolean {
  return orderListCustomerIdSchema.safeParse(value).success;
}
