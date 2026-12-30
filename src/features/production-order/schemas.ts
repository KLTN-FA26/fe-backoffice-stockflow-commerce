/**
 * Đơn sản xuất (kltn-docs 17 §4.3, §5.3; BE `ProductionOrderController`, `ProductionOrderDispatchController`) — DTO
 * parse một lần tại biên API. BE `non_null`: field null vắng mặt → `.nullish()`. Ngày `LocalDate` = "yyyy-MM-dd",
 * thời điểm `Instant` = ISO. Đơn sản xuất không ghi tiền (be#383, docs 17 BR-31 chốt 2026-11-19).
 */

import { z } from "zod";

import { PRODUCTION_ORDER_KINDS, PRODUCTION_ORDER_STATUSES } from "@/constants";
import { PLATE_SET_STATUSES } from "@/constants/quote-costing";
import { bePageSchema } from "@/lib/api/page-schema";
import { linePrintSchema } from "@/lib/domain/line-print";

/** BE `BigDecimal` → số JSON; nhận cả chuỗi số, chặn NaN. */
const beDecimal = z.union([z.number(), z.string()]).transform(Number).pipe(z.number());

export const productionOrderStatusSchema = z.enum(PRODUCTION_ORDER_STATUSES);

/** BE `PlateResponse`: bộ khuôn dòng in bằng, `holderName` là xưởng đang giữ. Null khi mã hàng chưa có bộ khuôn. */
export const productionOrderLinePlateDto = z.object({
  setId: z.string(),
  status: z.enum(PLATE_SET_STATUSES),
  expired: z.boolean(),
  holderName: z.string().nullish(),
  keepUntil: z.string().nullish(),
});

/** BE `ProductionOrderLine`. */
export const productionOrderLineDto = z.object({
  id: z.string(),
  orderLineId: z.string(),
  sku: z.string(),
  cartons: z.number().int(),
  unitsPerCarton: z.number().int(),
  totalUnits: z.number().int(),
  designSnapshotId: z.string().nullish(),
  printFileChecksum: z.string().nullish(),
  packingRequirements: z.string().nullish(),
  receivedCartons: z.number().int(),
  /** Đã bàn giao, kho chưa đếm xong (phiếu nháp mở từ bàn giao). */
  awaitingReceiptCartons: z.number().int(),
  /** Còn phải làm = đặt − chờ kho đếm − đã nhập; 0 khi đơn đã xong, huỷ hoặc đóng. */
  remainingCartons: z.number().int(),
  plate: productionOrderLinePlateDto.nullish(),
  /** Khuôn đang ở xưởng khác xưởng của đơn. */
  plateHolderDiffers: z.boolean().optional(),
  /** Xưởng khác còn đơn đang in bằng khuôn này, chưa nhận đủ. Chỉ cảnh báo; BE tự tắt khi đơn vào in hoặc kết thúc. */
  plateInUseElsewhere: z.boolean().optional(),
  /** FE-02 §B9: thông tin in kèm số tối thiểu + ngày làm của xưởng (không có thì của cách in); null khi không có. */
  print: linePrintSchema.nullish(),
});

/** BE `ProductionOrderHistoryEntry` — `by` vắng khi hệ thống chuyển (nhập kho, khách duyệt mẫu). */
export const productionOrderHistoryDto = z.object({
  from: productionOrderStatusSchema.nullish(),
  to: productionOrderStatusSchema,
  reason: z.string().nullish(),
  by: z.string().nullish(),
  /** #286: tên người chuyển kèm id; vắng (hệ thống / BE cũ) → nhãn dự phòng. */
  byName: z.string().nullish(),
  at: z.string(),
});

/**
 * Phần bảng sức chứa kho nhận FE dùng (BE `WarehouseCapacityService.Board`) — feature không import chéo
 * `warehouse-capacity` (feature-architecture), zod bỏ field thừa.
 */
export const capacityBoardSliceDto = z.object({
  warehouseId: z.string(),
  warehouseCode: z.string(),
  warehouseName: z.string(),
  projectedFreeM3: beDecimal,
  pendingM3: beDecimal,
  freeIfAllApprovedM3: beDecimal,
});

/**
 * BR-25 (docs 17 §4.3 bước 6–7): bảng sức chứa kho nhận lúc đọc và thể tích đơn còn mang về có vừa không — chỉ
 * cảnh báo, không chặn. Vắng khi kho không còn.
 */
export const productionOrderCapacityDto = z.object({
  board: capacityBoardSliceDto,
  neededM3: beDecimal.nullish(),
  exceedsProjected: z.boolean(),
  exceedsIfAllApproved: z.boolean(),
  shortfallM3: beDecimal.nullish(),
});

/** BE `OpenHandover`: một lần bàn giao kho chưa đếm xong — phiếu nhập nháp của nó và số thùng từng dòng. */
export const openHandoverDto = z.object({
  receiptId: z.string(),
  receiptNumber: z.string(),
  openedAt: z.string(),
  lines: z.array(z.object({ productionOrderLineId: z.string(), cartons: z.number().int() })),
});

/** BE `RelatedOrder`: đơn sản xuất liên quan, đủ để mở và đọc trạng thái. */
export const productionOrderRefDto = z.object({
  id: z.string(),
  code: z.string(),
  status: productionOrderStatusSchema,
});

/** BE `ProductionOrder` — danh sách không có `history`. */
export const productionOrderDto = z.object({
  id: z.string(),
  code: z.string(),
  salesOrderId: z.string(),
  /** #286: các trường tên / số kèm id — BE bỏ khi null nên đều tuỳ chọn, đọc kèm fallback. */
  salesOrderNumber: z.string().nullish(),
  deliveryBatchId: z.string(),
  customerId: z.string().nullish(),
  customerName: z.string().nullish(),
  customerCode: z.string().nullish(),
  /** Số đợt giao (BE `Integer`, vắng khi không đọc được đợt). */
  deliveryBatchSeq: z.number().int().nullish(),
  /** Đơn thường, bù thùng hỏng (`replaces…` = đơn gốc) hay phần giao bù của thẻ giao thiếu. */
  kind: z.enum(PRODUCTION_ORDER_KINDS),
  replacesProductionOrderId: z.string().nullish(),
  replacesProductionOrderCode: z.string().nullish(),
  /** Đơn bù đã lập cho đơn này. */
  replacements: z.array(productionOrderRefDto).nullish(),
  /** Xưởng in, của chính kho nhận (ADR-0023). */
  workshopId: z.string(),
  workshopCode: z.string().nullish(),
  workshopName: z.string().nullish(),
  receivingWarehouseId: z.string(),
  receivingWarehouseCode: z.string().nullish(),
  receivingWarehouseName: z.string().nullish(),
  needByDate: z.string(),
  status: productionOrderStatusSchema,
  sampleApprovalRequired: z.boolean(),
  sampleRequiredByDefault: z.boolean(),
  sampleWaiverReason: z.string().nullish(),
  note: z.string().nullish(),
  drawnUpBy: z.string(),
  drawnUpByName: z.string().nullish(),
  // Chỉ còn ở đơn trước 2026-11-20 (bỏ bước duyệt, docs 17 BR-23) — BE vẫn trả cho đơn cũ
  submittedAt: z.string().nullish(),
  approvedBy: z.string().nullish(),
  approvedByName: z.string().nullish(),
  approvedAt: z.string().nullish(),
  returnedReason: z.string().nullish(),
  sentAt: z.string().nullish(),
  /** Người gửi cho xưởng (đơn trước 2026-11-20: người duyệt). */
  sentBy: z.string().nullish(),
  sentByName: z.string().nullish(),
  productionStartedAt: z.string().nullish(),
  expectedCompletionDate: z.string().nullish(),
  /** Ghi chú khi ghi nhận nhận đơn (docs 17 §4.3 bước 8) — ghi một lần; vắng khi thiếu `production-dispatch:READ`. */
  acceptanceNote: z.string().nullish(),
  cancelledAt: z.string().nullish(),
  cancellationReason: z.string().nullish(),
  closedAt: z.string().nullish(),
  closingReason: z.string().nullish(),
  /** Vắng với người không có `warehouse-capacity:READ`. */
  capacity: productionOrderCapacityDto.nullish(),
  lines: z.array(productionOrderLineDto),
  openHandovers: z.array(openHandoverDto),
  history: z.array(productionOrderHistoryDto).nullish(),
  version: z.number().int(),
});

export const productionOrderPageDto = bePageSchema(productionOrderDto);

/** BE `DownloadLink` — link vài phút, không log. */
export const downloadLinkDto = z.object({ url: z.string(), expiresAt: z.string().nullish() });

export * from "./related-schemas";
