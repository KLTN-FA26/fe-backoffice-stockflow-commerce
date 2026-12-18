/**
 * Đơn sản xuất (kltn-docs 17 §4.3, §5.3; BE `ProductionOrderController`, `ProductionOrderDispatchController`) — DTO
 * parse một lần tại biên API. BE `non_null`: field null vắng mặt → `.nullish()`. Ngày `LocalDate` = "yyyy-MM-dd",
 * thời điểm `Instant` = ISO. Đơn sản xuất không ghi tiền (be#383, docs 17 BR-31 chốt 2026-11-19).
 */

import { z } from "zod";

import { PRODUCTION_ORDER_STATUSES } from "@/constants";
import { PLATE_SET_STATUSES } from "@/constants/quote-costing";
import { bePageSchema } from "@/lib/api/page-schema";
import { linePrintSchema } from "@/lib/domain/line-print";

/** BE `BigDecimal` → số JSON; nhận cả chuỗi số, chặn NaN. */
const beDecimal = z.union([z.number(), z.string()]).transform(Number).pipe(z.number());

export const productionOrderStatusSchema = z.enum(PRODUCTION_ORDER_STATUSES);

/**
 * BE `PlateResponse`: bộ khuôn dòng in bằng; `holderName` chỉ có khi người đọc thấy được nhà in. Null khi mã hàng chưa
 * có bộ khuôn.
 */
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
  plate: productionOrderLinePlateDto.nullish(),
  /** Khuôn đang ở nhà in khác đơn vị sản xuất của đơn. */
  plateHolderDiffers: z.boolean().optional(),
  /** FE-02 §B9: thông tin in kèm số tối thiểu + ngày làm của đơn vị (không có thì của cách in); null khi không có. */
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
  /**
   * Đơn vị sản xuất và ghi chú nhận đơn — BE bỏ khỏi JSON với người không có `production-dispatch:READ` (§C-G G-2,
   * QUYET-DINH B6); `capacity` vắng (và `capacityComputed` false) với người không có `warehouse-capacity:READ`.
   */
  producerId: z.string().nullish(),
  producerName: z.string().nullish(),
  producerCode: z.string().nullish(),
  /** HOP-DONG-API 18/12 §8.4: đơn của đơn bán có phương án đã khoá — đơn vị sản xuất chỉ đọc. */
  fromRoute: z.boolean().default(false),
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
  /** Người gửi cho đơn vị sản xuất (đơn trước 2026-11-20: người duyệt). */
  sentBy: z.string().nullish(),
  sentByName: z.string().nullish(),
  productionStartedAt: z.string().nullish(),
  expectedCompletionDate: z.string().nullish(),
  /** Ghi chú khi ghi nhận nhận đơn (docs 17 §4.3 bước 8) — ghi một lần. */
  acceptanceNote: z.string().nullish(),
  cancelledAt: z.string().nullish(),
  cancellationReason: z.string().nullish(),
  closedAt: z.string().nullish(),
  closingReason: z.string().nullish(),
  capacity: productionOrderCapacityDto.nullish(),
  lines: z.array(productionOrderLineDto),
  history: z.array(productionOrderHistoryDto).nullish(),
  version: z.number().int(),
});

export const productionOrderPageDto = bePageSchema(productionOrderDto);

export { dispatchDto, dispatchMessageDto, downloadLinkDto } from "./dispatch-schemas";

/**
 * Dòng đơn bán (`GET /orders/{id}`, BE `OrderResponse.Line`) — chỉ phần panel lập Đơn sản xuất cần để biết hàng in là
 * hàng nào: tên thiết kế và snapshot khách đã xác nhận (xem ảnh). Feature không import chéo `order`.
 */
export const salesOrderLinesDto = z.object({
  /** Tên + mã khách BE kèm sẵn trên đơn (BE-15) — panel không cần quyền đọc danh mục khách. */
  customerName: z.string().nullish(),
  customerCode: z.string().nullish(),
  lines: z
    .array(
      z.object({
        lineId: z.string(),
        designSnapshotId: z.string().nullish(),
        designName: z.string().nullish(),
        /** Ảnh xem trước BE ký sẵn (link ngắn hạn) — đa số dòng có cái này thay cho snapshot. */
        previewUrl: z.string().nullish(),
        unitsPerCarton: z.number().int().nullish(),
      }),
    )
    .default([]),
});

/** Phần lịch giao của đơn bán FE cần để hiện số đơn + cửa sổ giao (`GET /orders/{id}/delivery-batches`). */
export const salesOrderBatchesDto = z.object({
  orderId: z.string(),
  orderNumber: z.string().nullish(),
  batches: z
    .array(
      z.object({
        batchId: z.string(),
        seq: z.number().int(),
        windowStart: z.string().nullish(),
        windowEnd: z.string().nullish(),
        /** Thùng cần / đã giữ ở kho xuất theo dòng — panel lập Đơn sản xuất hiện số đã có sẵn. */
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
      }),
    )
    .default([]),
});

/**
 * Phiếu nhập của một Đơn sản xuất (`GET /goods-receipts?productionOrderId=`, BE `GoodsReceiptRowResponse`) — phần chi
 * tiết Đơn sản xuất cần. Feature không import chéo `receipt`; trạng thái để chuỗi, nhãn tra ở `RECEIPT_STATUS_BY_API`.
 */
export const productionReceiptRowDto = z.object({
  id: z.string(),
  number: z.string(),
  warehouseCode: z.string().nullish(),
  status: z.string(),
  receivedAt: z.string(),
  receivedByName: z.string().nullish(),
  confirmedAt: z.string().nullish(),
});

export const productionReceiptPageDto = bePageSchema(productionReceiptRowDto);
