import { z } from "zod";

import {
  ORDER_DELIVERY_FAILURE_REASONS,
  ORDER_SHIPMENT_READ_STATUSES,
} from "@/constants/labels-order";
import { SETTLEMENT_BLOCKERS, SETTLEMENT_BRANCHES } from "@/constants/labels-order-settlement";
import { ORDER_STATUS_UNKNOWN, QUOTE_FEE_KINDS } from "@/constants/statuses";

import { linePrintSchema } from "@/lib/domain/line-print";

import { orderShipmentLineDtoSchema } from "./schemas";

export const orderDeliveryFailureReasonSchema = z.enum([
  ...ORDER_DELIVERY_FAILURE_REASONS,
  ORDER_STATUS_UNKNOWN,
]);

/**
 * Dòng đơn. `isCustom`: dòng in theo thiết kế ⇔ `designSnapshotId != null`
 * (BE `OrderLine#isMadeToOrder`, docs 14 BR-02) — BE không có cờ riêng.
 */
export const orderLineSchema = z.object({
  lineId: z.string(),
  sku: z.string(),
  quantity: z.number().int(),
  /** null khi người đọc không xem tiền của đơn (Kho, Điều phối SX). */
  unitPrice: z.number().nullable(),
  lineTotal: z.number().nullable(),
  isCustom: z.boolean(),
  designSnapshotId: z.string().nullable(),
  /** Phiếu giữ hàng của dòng — BE chỉ trả mã, chưa có API xem chi tiết reservation. */
  reservationIds: z.array(z.string()),
  /** null khi BE không trả (dòng danh sách / đơn chưa có lô giao). */
  shippedQuantity: z.number().int().nullable(),
  deliveredQuantity: z.number().int().nullable(),
  cancelledQuantity: z.number().int().nullable(),
  /** Số thùng / cái mỗi thùng (đơn từ báo giá theo thùng); null với dòng theo cái. */
  cartons: z.number().int().nullable(),
  unitsPerCarton: z.number().int().nullable(),
  /** R5-3: tên thiết kế của dòng; vắng khi BE chưa trả. */
  designName: z.string().nullish(),
  /** F3: giá một thùng; vắng khi BE chưa trả / dòng không theo thùng / giá bị ẩn. */
  cartonPrice: z.number().nullish(),
  /** FE-02 §B9: thông tin in (chỉ đọc); null khi BE không trả. */
  print: linePrintSchema.nullish(),
});

export const orderShipmentSchema = z.object({
  shipmentId: z.string(),
  status: z.enum(ORDER_SHIPMENT_READ_STATUSES),
  handedOverAt: z.string().nullable(),
  outcomeAt: z.string().nullable(),
  failureReason: orderDeliveryFailureReasonSchema.nullable(),
  /** Rỗng khi BE không gửi `lines`. */
  lines: z.array(orderShipmentLineDtoSchema),
  /** Q-12: BE nói lô còn đóng được như thất lạc; null = BE chưa trả (luật dự phòng ở `canCloseLostShipment`). */
  lostClosable: z.boolean().nullable(),
});

/**
 * Khối điều kiện hoàn tất / đóng đơn do BE tính (F-1, `schemas.ts#settlementReadinessDtoSchema`). Mã chặn đã biết có
 * `known: true`; mã BE thêm sau giữ nguyên chuỗi với `known: false`.
 */
export const settlementReadinessSchema = z.object({
  branch: z.enum([...SETTLEMENT_BRANCHES, ORDER_STATUS_UNKNOWN]),
  returnWindowDays: z.number().int().nullable(),
  returnWindowEndsAt: z.string().nullable(),
  owing: z.boolean(),
  openReturn: z.boolean(),
  uninvoicedShipmentIds: z.array(z.string()),
  shippingFeeUninvoiced: z.boolean(),
  refundOutstanding: z.boolean(),
  completionHeld: z.boolean(),
  completesAt: z.string().nullable(),
  closesAt: z.string().nullable(),
  blockers: z.array(
    z.union([
      z.object({ code: z.enum(SETTLEMENT_BLOCKERS), known: z.literal(true) }),
      z.object({ code: z.string(), known: z.literal(false) }),
    ]),
  ),
  returnAdjustmentUnissued: z.boolean(),
  /** Sale giữ hoàn tất được ngay (BE `completionHoldable`). */
  completionHoldable: z.boolean(),
  /** Audit r3 EINV-7: còn bản giảm do giao không thành công chưa phát hành — dòng thông tin, không chặn. */
  deliveryReductionUnissued: z.boolean(),
});

/** Dòng phí của đơn (4B-3); field BE vắng → null. */
export const orderFeeSchema = z.object({
  kind: z.enum([...QUOTE_FEE_KINDS, ORDER_STATUS_UNKNOWN]),
  sku: z.string().nullable(),
  amount: z.number(),
  taxRate: z.number().nullable(),
  taxAmount: z.number().nullable(),
  /** CARTON_SURCHARGE only — see `orderFeeDtoSchema`. */
  cartonSurchargePerCarton: z.number().nullish(),
  cartonSurchargeReason: z.string().nullish(),
  cartons: z.number().int().nullish(),
});

export const orderCancellationSchema = z.object({
  reasonCode: z.string().nullable(),
  reason: z.string().nullable(),
  retainedAmount: z.number().nullable(),
  feeReason: z.string().nullable(),
  feeDetail: z.string().nullable(),
  feeAmount: z.number().nullable(),
  feeBearer: z.string().nullable(),
});
