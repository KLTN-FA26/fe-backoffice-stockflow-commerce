/**
 * Lịch giao của một đơn — DTO BE `DeliveryBatchService.Schedule` (`GET /orders/{id}/delivery-batches`, docs 17 §4.5,
 * §5.5, BR-28): đợt nào, cửa sổ hợp đồng + cửa sổ hiệu lực, trạng thái hiển thị, đã release chưa, thùng theo SKU, lịch
 * sử dời cửa sổ. Jackson `non_null`: field null bị bỏ → `.nullish()`. Trạng thái hiển thị lạ → "UNKNOWN" (không đoán).
 */

import { z } from "zod";

import { releaseReadinessDtoSchema } from "./release-readiness-schemas";

/** BE `DeliveryBatchService.BatchState` — trạng thái HIỂN THỊ của đợt (docs 17 §5.5), không phải trạng thái đơn. */
export const DELIVERY_BATCH_STATES = [
  "AWAITING_STOCK",
  "READY",
  "IN_DELIVERY",
  "DELIVERED",
  "CLOSED",
] as const;

/** BE `DeliveryBatchService.EvidenceMessage`: `text` rỗng khi tin chỉ có tệp hoặc khách đã thu hồi tin sau đó. */
export const beEvidenceMessageSchema = z.object({
  kind: z.string().nullish(),
  text: z.string().nullish(),
  sentAt: z.string().nullish(),
  /** Khách đã thu hồi tin sau khi Sale dùng làm bằng chứng: chữ và tệp không còn hiện với ai. */
  deleted: z.boolean().nullish(),
});

/** BE `DeliveryBatchService.WindowChangeView` — một lần dời cửa sổ (BR-28): cửa sổ cũ / mới, lý do, bằng chứng, người. */
export const beWindowChangeSchema = z.object({
  id: z.string(),
  oldStart: z.string().nullish(),
  oldEnd: z.string().nullish(),
  newStart: z.string().nullish(),
  newEnd: z.string().nullish(),
  /** BE `WindowChangeReason`: CUSTOMER_REQUEST | SELLER_DELAY — mã lạ hiện nguyên văn. */
  reason: z.string(),
  note: z.string().nullish(),
  /** Bằng chứng là tệp: tên tệp; là tin nhắn chat: id tin nhắn — đúng một trong hai (BR-28). */
  evidenceFileName: z.string().nullish(),
  evidenceMessageId: z.string().nullish(),
  /** Tin nhắn dùng làm bằng chứng như đang đọc được (BE `EvidenceMessage`): nội dung + giờ gửi — màn hiện cái này, không hiện id. */
  evidenceMessage: beEvidenceMessageSchema.nullish(),
  changedBy: z.string().nullish(),
  /** Tên người dời (BE #342, staff read; docs 17 BR-28 / §5.2) — thiếu thì không hiện gì, không bao giờ hiện id. */
  changedByName: z.string().nullish(),
  changedAt: z.string().nullish(),
});

/**
 * BE `BlockingInstallment` (HOP-DONG-API-2 §C6 BS1): một đợt thanh toán chưa trả đang chặn bàn giao của đợt giao — trả
 * khi ký (ON_SIGNING) hoặc trước khi giao (BEFORE_DELIVERY) của chính đợt này hoặc không gắn đợt nào (docs 15 BR-08).
 */
export const beBlockingInstallmentSchema = z.object({
  installmentId: z.string(),
  seq: z.number().int(),
  /** Mốc BE (`InstallmentMilestone`); mã lạ giữ nguyên chuỗi, nhãn rơi về "Không rõ". */
  milestone: z.string(),
  deliveryBatchId: z.string().nullish(),
  outstanding: z.number(),
  dueDate: z.string().nullish(),
  status: z.string().nullish(),
});

/**
 * BE `BatchPayment` (§C6 BS1): số phải thu trước khi bàn giao đợt này; `blocksHandover` = còn phải thu > 0 và đợt chưa
 * giao / chưa đóng. Cả khối null khi đơn không trả theo hợp đồng (hoặc BE cũ) → màn ẩn cột "Thanh toán của đợt".
 * `installments` null / vắng khi người xem không có `payment-installments:READ` (BE-2 review S2-4): số phải thu vẫn có,
 * các đợt thanh toán đằng sau thì không — màn chỉ ghi "chưa thu đủ", không ghi số, không liệt kê, không báo lỗi.
 */
export const beBatchPaymentSchema = z.object({
  dueBeforeHandover: z.number(),
  currency: z.string(),
  blocksHandover: z.boolean(),
  installments: z.array(beBlockingInstallmentSchema).nullish(),
  /**
   * K5: Sale đã cho đợt giao trước khi thu (lần cho phép còn hiệu lực `handoverGrantId`). Lần cho phép chỉ bỏ tiền trước
   * giao của CHÍNH đợt này khỏi `dueBeforeHandover`; tiền trả khi ký và tiền trước giao không gắn đợt vẫn chặn
   * (`blocksHandover` có thể vẫn true). `installments` vẫn liệt kê mọi khoản còn nợ.
   */
  handoverGranted: z.boolean().nullish(),
  handoverGrantId: z.string().nullish(),
  /**
   * BE #646: mọi khoản đang chặn đợt là tiền trước giao của chính đợt → cho giao trước mới mở được đợt; false khi đã
   * cho, đợt đã giao / đã đóng, hoặc còn tiền khi ký. Nút "Cho giao trước" chỉ hiện khi true (vắng = không hiện).
   */
  handoverGrantable: z.boolean().nullish(),
});

export const beDeliveryBatchSchema = z.object({
  batchId: z.string(),
  seq: z.number().int(),
  /** Cửa sổ ghi trên hợp đồng đã ký — không đổi (docs 14 BR-14). */
  contractWindowStart: z.string().nullish(),
  contractWindowEnd: z.string().nullish(),
  /** Cửa sổ HIỆU LỰC (lần dời mới nhất, hoặc của hợp đồng khi chưa dời). */
  windowStart: z.string().nullish(),
  windowEnd: z.string().nullish(),
  state: z.enum([...DELIVERY_BATCH_STATES, "UNKNOWN"]).catch("UNKNOWN"),
  late: z.boolean().nullish(),
  /** Có = kho đã release đợt này. */
  releasedAt: z.string().nullish(),
  /** HOP-DONG-API-2 §C6 BS1: lúc đợt được giao xong; vắng = chưa giao (hoặc BE cũ). */
  deliveredAt: z.string().nullish(),
  /** §C6 BS1: tình trạng thanh toán của đợt; vắng / null = không hiện cột. Khách không bao giờ nhận khối này. */
  payment: beBatchPaymentSchema.nullish(),
  lines: z
    .array(
      z.object({
        orderLineId: z.string(),
        sku: z.string().nullish(),
        cartons: z.number().int(),
        heldCartons: z.number().int(),
      }),
    )
    .default([]),
  windowChanges: z.array(beWindowChangeSchema).default([]),
});

export const beDeliveryScheduleSchema = z.object({
  orderId: z.string(),
  orderNumber: z.string().nullish(),
  contractNumber: z.string().nullish(),
  batches: z.array(beDeliveryBatchSchema).default([]),
  /** Soát luồng L2: đợt nào kho xuất kho được lúc này (hộp thoại chỉ cho chọn đợt đó). */
  releaseReadiness: releaseReadinessDtoSchema.nullish(),
});
