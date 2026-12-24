/**
 * Phần của đơn bán, lịch giao và phiếu nhập mà màn Đơn sản xuất đọc — tách khỏi `schemas.ts`, nơi re-export.
 */

import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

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
  /** Thùng đã dán nhãn trên phiếu. */
  cartons: z.number().int(),
  /** Thùng bàn giao kèm phiếu; 0 = kho tự lập. */
  handedOverCartons: z.number().int(),
});

export const productionReceiptPageDto = bePageSchema(productionReceiptRowDto);
