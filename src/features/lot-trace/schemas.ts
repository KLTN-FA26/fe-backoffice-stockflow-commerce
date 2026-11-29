/**
 * Truy xuất lô — schema tại biên API, khớp đúng DTO của BE `inventory` `LotTraceController` (`/inventory/lots`):
 * `LotTraceResponse(Lot lot, List<Balance> balances, List<Hold> holds, List<OrderLeg> orders)` và
 * `LotTraceResponse.Movement` (`internal/controller/dto/LotTraceResponse.java`). Trường BE luôn gửi là **bắt buộc** — sai
 * tên thì parse hỏng và màn báo lỗi, không lặng lẽ hiện "—"; chỉ trường BE có thể bỏ khỏi JSON (`non_null`: cột null
 * trong bảng, nhãn tra không ra, số bị ẩn khi kiểm kê) là `.nullish()`. Mã trạng thái / loại giữ là chuỗi (BE thêm mã
 * mới không làm hỏng trang); nguồn gốc tolerant (`UNKNOWN`).
 */

import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

import { LOT_ORIGINS } from "./labels";

const origin = z.union([z.enum(LOT_ORIGINS), z.string().transform(() => "UNKNOWN" as const)]);
/** Số BE `long` / `int` nguyên thuỷ: luôn có trong JSON. */
const count = z.number().int();

/** BE `LotTraceResponse.Lot` — dòng danh sách và phần `lot` của chi tiết (đơn vị: cái). */
export const lotSchema = z.object({
  lotId: z.string(),
  sku: z.string(),
  /** `stock_lot.lot_number` có thể trống (lô `UNTRACED` cũ); lô theo Đơn sản xuất = mã Đơn sản xuất (03 BR-03). */
  lotNumber: z.string().nullish(),
  receivedAt: z.string().nullish(),
  /** `PRODUCTION_ORDER` hoặc `UNTRACED` (tồn vào kho không có phiếu nhận). */
  origin,
  receivingWarehouseId: z.string().nullish(),
  receivedQuantity: count,
  onHand: count,
  available: count,
  held: count,
  productionOrderId: z.string().nullish(),
  productionOrderCode: z.string().nullish(),
  receivingWarehouseCode: z.string().nullish(),
  receivingWarehouseName: z.string().nullish(),
});

/**
 * BE `LotTraceResponse.Balance` — số cái của lô tại một vị trí, một trạng thái tồn. `onHand` / `held` vắng khi
 * `hiddenDuringCount` (phiếu kiểm kê đang giữ vị trí và người xem không có `inventory-cycle-counts:APPROVE`, SCRUM-146).
 * BE không gửi kho riêng: kho là tiền tố của `locationCode`.
 */
export const lotBalanceSchema = z.object({
  locationCode: z.string(),
  status: z.string(),
  onHand: count.nullish(),
  held: count.nullish(),
  hiddenDuringCount: z.boolean(),
});

/**
 * BE `LotTraceResponse.Hold` — một lần giữ / phân bổ trên thùng của lô, MỌI trạng thái (đang giữ, đã lấy, đã nhả…):
 * `allocatedFrom` có = phân bổ khi release; `closedAt` vắng khi còn hiệu lực.
 */
export const lotHoldSchema = z.object({
  reservationId: z.string(),
  orderId: z.string(),
  orderNumber: z.string().nullish(),
  allocatedFrom: z.string().nullish(),
  locationCode: z.string(),
  quantity: count,
  status: z.string(),
  reservedAt: z.string(),
  closedAt: z.string().nullish(),
});

/** BE `LotTraceResponse.OrderLeg` — đơn đã lấy hàng của lô: số lấy khỏi kệ và số trả lại kệ (không phải "đã giao"). */
export const lotOrderLegSchema = z.object({
  orderId: z.string(),
  orderNumber: z.string().nullish(),
  picked: count,
  putBack: count,
  firstAt: z.string(),
  lastAt: z.string(),
});

export const lotTraceSchema = z.object({
  lot: lotSchema,
  balances: z.array(lotBalanceSchema),
  holds: z.array(lotHoldSchema),
  orders: z.array(lotOrderLegSchema),
});

export const lotPageSchema = bePageSchema(lotSchema);

/**
 * BE `LotTraceResponse.Movement` — một dòng sổ kho của lô (`GET /inventory/lots/{lotId}/movements`, cũ trước). BE không
 * gửi LPN của thùng; vị trí đi / đến vắng ở phía không có (nhập: không có "từ", lấy hàng: không có "đến").
 */
export const lotMovementSchema = z.object({
  movementId: z.string(),
  type: z.string(),
  fromLocation: z.string().nullish(),
  toLocation: z.string().nullish(),
  quantity: count,
  fromStatus: z.string().nullish(),
  toStatus: z.string().nullish(),
  referenceType: z.string(),
  referenceId: z.string(),
  orderId: z.string().nullish(),
  orderNumber: z.string().nullish(),
  actorId: z.string().nullish(),
  occurredAt: z.string(),
  reason: z.string().nullish(),
  /** Tên người làm; vắng với dòng hệ thống hoặc người không tra được. */
  actorName: z.string().nullish(),
});

export const lotMovementPageSchema = bePageSchema(lotMovementSchema);
