import { z } from "zod";

import { SETTLEMENT_BLOCKERS, SETTLEMENT_BRANCHES } from "@/constants/labels-order-settlement";
import { ORDER_STATUS_UNKNOWN, QUOTE_FEE_KINDS } from "@/constants/statuses";

import { linePrintSchema } from "@/lib/domain/line-print";

import { tolerantEnum } from "./order-base-schemas";
import {
  orderDeliveryFailureReasonDtoSchema,
  orderShipmentStatusDtoSchema,
} from "./order-base-schemas";

/** BE `OrderResponse.Line` — tiền là BigDecimal, JSON ra number. */
export const orderLineDtoSchema = z.object({
  lineId: z.string(),
  sku: z.string(),
  quantity: z.number().int(),
  /** null / vắng khi người đọc không xem tiền của đơn (BE: không có payment-installments:READ — Kho, Điều phối SX). */
  unitPrice: z.number().nullish(),
  lineTotal: z.number().nullish(),
  reservationIds: z.array(z.string()).default([]),
  designSnapshotId: z.string().nullish(),
  designChecksum: z.string().nullish(),
  /** Số đơn vị nằm trong lô còn ở bên vận chuyển / khách (BE PR #133, omit khi null). */
  shippedQuantity: z.number().int().nullish(),
  /** Số đơn vị ở các lô đã giao. */
  deliveredQuantity: z.number().int().nullish(),
  /** Số đơn vị đã đóng ở đơn giao một phần — sẽ không được giao. */
  cancelledQuantity: z.number().int().nullish(),
  /** 4B-2: số thùng đặt; `quantity` = thùng × `unitsPerCarton`. Vắng với dòng không đặt theo thùng. */
  cartons: z.number().int().nullish(),
  unitsPerCarton: z.number().int().nullish(),
  /** R5-3 (optional until the BE ships it): the line's design name and a short-lived preview URL. */
  designName: z.string().nullish(),
  previewUrl: z.string().nullish(),
  /** BE-API F3: giá một thùng (`unitPrice × unitsPerCarton`); vắng với dòng không theo thùng / khi giá bị ẩn. */
  cartonPrice: z.number().nullish(),
  /** FE-02 §B9: thông tin in — chỉ `GET /orders/{id}` trả, null ở chỗ khác. */
  print: linePrintSchema.nullish(),
});

/** BE `OrderResponse.ShipmentLine`. */
export const orderShipmentLineDtoSchema = z.object({
  lineId: z.string(),
  quantity: z.number().int(),
});

/**
 * BE `OrderResponse.Shipment` — lô giao của đơn (split shipments, G4-Q3). Không có tiền: giá trị / công nợ / COD của lô
 * BE đã bỏ (4B-10) — tiền ở các đợt thanh toán (WF-05 BO-08).
 */
export const orderShipmentDtoSchema = z.object({
  shipmentId: z.string(),
  status: orderShipmentStatusDtoSchema,
  handedOverAt: z.string().nullish(),
  outcomeAt: z.string().nullish(),
  failureReason: orderDeliveryFailureReasonDtoSchema.nullish(),
  lines: z.array(orderShipmentLineDtoSchema).nullish(),
  /**
   * WF-05 Q-12 (F-5, đề nghị G1): BE cho "đóng phần thất lạc" lô này không (giao thất bại vì LOST VÀ đơn còn nợ đơn vị
   * của lô). Lô đã đóng vẫn giữ DELIVERY_FAILED + LOST, nên FE không tự biết — vắng thì FE dùng luật dự phòng.
   */
  lostClosable: z.boolean().nullish(),
});

/** Boolean của khối điều kiện: vắng (BE bỏ field) → false. */
const flag = z
  .boolean()
  .nullish()
  .transform((value) => value ?? false);

/**
 * BE `OrderResponse.settlementReadiness` (WF-05 contract F-1, BE-34): vì sao đơn chưa tự hoàn tất / chưa tự đóng, do BE
 * tính (`OrderSettlementService`). Mọi field tuỳ chọn ở FE (BE G1 có thể chưa ship); `branch` / mã chặn lạ không làm hỏng
 * màn: nhánh lạ → `UNKNOWN`, mã chặn lạ giữ nguyên chuỗi để hiện "điều kiện khác". `returnAdjustmentUnissued` (Q-16,
 * X-6): dòng thông tin, không chặn.
 */
export const settlementReadinessDtoSchema = z
  .object({
    branch: tolerantEnum(SETTLEMENT_BRANCHES, ORDER_STATUS_UNKNOWN).nullish(),
    returnWindowDays: z.number().int().nullish(),
    returnWindowEndsAt: z.string().nullish(),
    owing: flag,
    openReturn: flag,
    uninvoicedShipmentIds: z.array(z.string()).nullish(),
    shippingFeeUninvoiced: flag,
    refundOutstanding: flag,
    completionHeld: flag,
    completesAt: z.string().nullish(),
    closesAt: z.string().nullish(),
    blockers: z.array(z.string()).nullish(),
    returnAdjustmentUnissued: flag,
    /**
     * Audit r2 lifecycle M-4 (BE `Order.completionHoldable`, settlement 9e98660b): Sale "Giữ hoàn tất" được ngay lúc này —
     * đúng luật BE áp khi giữ, false khi đang giữ. Vắng (BE cũ) → false: không đoán bằng luật riêng của FE.
     */
    completionHoldable: flag,
    /**
     * Audit r3 EINV-7 (BE r3b): còn bản giảm do giao không thành công của đơn (hoá đơn của lô giảm về 0, hoặc phần phí vận
     * chuyển được miễn giảm trên hoá đơn phần phí còn lại) là nháp / bị từ chối / đang ở NCC — dòng thông tin như Q-16,
     * không chặn đóng. Vắng (BE cũ) → false.
     */
    deliveryReductionUnissued: flag,
  })
  .transform((dto) => ({
    branch: dto.branch ?? ORDER_STATUS_UNKNOWN,
    returnWindowDays: dto.returnWindowDays ?? null,
    returnWindowEndsAt: dto.returnWindowEndsAt ?? null,
    owing: dto.owing,
    openReturn: dto.openReturn,
    uninvoicedShipmentIds: dto.uninvoicedShipmentIds ?? [],
    shippingFeeUninvoiced: dto.shippingFeeUninvoiced,
    refundOutstanding: dto.refundOutstanding,
    completionHeld: dto.completionHeld,
    completesAt: dto.completesAt ?? null,
    closesAt: dto.closesAt ?? null,
    blockers: (dto.blockers ?? []).map((code) =>
      (SETTLEMENT_BLOCKERS as readonly string[]).includes(code)
        ? { code: code as (typeof SETTLEMENT_BLOCKERS)[number], known: true as const }
        : { code, known: false as const },
    ),
    returnAdjustmentUnissued: dto.returnAdjustmentUnissued,
    completionHoldable: dto.completionHoldable,
    deliveryReductionUnissued: dto.deliveryReductionUnissued,
  }));

/** BE `OrderResponse.Fee` (4B-3, 14 BR-17/BR-20/BR-21): dòng phí của đơn kèm VAT; `kind` lạ → `UNKNOWN`. */
export const orderFeeDtoSchema = z.object({
  kind: tolerantEnum(QUOTE_FEE_KINDS, ORDER_STATUS_UNKNOWN),
  /** PLATE_FEE: SKU được làm khuôn lần đầu; vắng với SHIPPING_FEE. */
  sku: z.string().nullish(),
  amount: z.number(),
  taxRate: z.number().nullish(),
  taxAmount: z.number().nullish(),
  /**
   * CARTON_SURCHARGE (pricing plan 2026-12-03 §4, BE `OrderResponse.Fee`): the surcharge per carton, the cartons and
   * the reason the customer reads; absent on every other kind (the line then shows its amount only).
   */
  cartonSurchargePerCarton: z.number().nullish(),
  cartonSurchargeReason: z.string().nullish(),
  cartons: z.number().int().nullish(),
});

/**
 * BE `OrderResponse.Cancellation` — có khi đơn CANCELLED. `reason` = "CODE" hoặc "CODE: ghi chú";
 * fee* chỉ có khi huỷ giữ khoản thoả thuận (decision Q2); `feeDetail` chỉ nhân viên đọc.
 */
export const orderCancellationDtoSchema = z.object({
  reasonCode: z.string().nullish(),
  reason: z.string().nullish(),
  retainedAmount: z.number().nullish(),
  feeReason: z.string().nullish(),
  feeDetail: z.string().nullish(),
  feeAmount: z.number().nullish(),
  /** D46/D50: chỉ nhân viên thấy ("CUSTOMER" | "COMPANY"). */
  feeBearer: z.string().nullish(),
});
