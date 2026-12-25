/**
 * Kho xuất của đơn — schema (BE `ShippingWarehouseService`, docs 17 §4.2 bước 2-3, BR-21, BR-22, BR-25).
 *
 * Hai lớp, KHÔNG trộn (api-conventions §3.1): DTO = hình dạng BE trả (`Options`, `Coverage` — record trong
 * `ShippingWarehouseService`), parse MỘT lần ở `shipping-warehouse-api.ts`; Input = form Điều phối gửi đi.
 * BE bật `default-property-inclusion: non_null` nên field null bị bỏ khỏi JSON → `.nullish()` / `omittedOrNull`.
 */

import { z } from "zod";

import { SHIPPING_WAREHOUSE_CHANGE_LOCKS } from "@/constants/labels-order-shipping-warehouse";
import { omittedOrNull } from "@/lib/validation/primitives";

const cartonCount = z.number().int().nonnegative();
const volumeM3 = z.number().nullish();

/** BE `LineAvailability`: dòng hàng tại một kho — số thùng đặt và số thùng còn khả dụng ở kho đó. */
export const shippingLineAvailabilitySchema = z.object({
  lineId: z.string(),
  sku: z.string(),
  cartons: cartonCount,
  availableCartons: cartonCount,
});

/** BE `UnprintableLine`: dòng kho không in được và mã cách in của thiết kế (null = duyệt mà không ghi cách in). */
export const shippingUnprintableLineSchema = z.object({
  sku: z.string(),
  printMethod: omittedOrNull(z.string()),
});

/**
 * BE `Option`: một kho đơn có thể in và xuất từ đó (ADR-0023: kho in cả đơn ở xưởng của mình rồi giao) + sức chứa (m³, docs 06 §4.6). `neededM3` null khi thùng của một SKU chưa có
 * kích thước; `exceedsProjected` / `exceedsIfAllApproved` là CẢNH BÁO (BR-25), không bao giờ là từ chối. Người gọi không có
 * `warehouse-capacity:READ` (Sale — HOP-DONG-API-1 §C-W W-1, QUYET-DINH B3) nhận cả bốn số m³ rỗng (vắng khỏi JSON); hai
 * cờ cảnh báo vẫn có.
 */
export const shippingWarehouseOptionSchema = z.object({
  warehouseId: z.string(),
  warehouseCode: z.string(),
  warehouseName: z.string(),
  holdsEveryLine: z.boolean(),
  availableCartons: cartonCount,
  lines: z.array(shippingLineAvailabilitySchema).default([]),
  /** In được mọi dòng của đơn → mới chọn được (BE từ chối kho khác bằng 409 WAREHOUSE_CANNOT_PRINT). */
  printsEveryLine: z.boolean(),
  unprintableLines: z.array(shippingUnprintableLineSchema),
  /** SKU của đơn mà một xưởng của kho đang giữ khuôn. */
  plateSkus: z.array(z.string()),
  /** Xưởng đang dùng của kho; rỗng → kho không in được gì. */
  workshops: z.array(
    z.object({ workshopId: z.string(), workshopCode: z.string(), workshopName: z.string() }),
  ),
  projectedFreeM3: volumeM3,
  pendingM3: volumeM3,
  freeIfAllApprovedM3: volumeM3,
  neededM3: volumeM3,
  exceedsProjected: z.boolean().default(false),
  exceedsIfAllApproved: z.boolean().default(false),
});

/**
 * `changeLock` (§C-W W-1). BE cũ chưa gửi → `NONE` (BE vẫn chặn bằng 409); mã lạ của BE mới → cũng `NONE`: FE không bịa
 * lý do, nút chọn vẫn bấm được và BE trả 409 kèm câu báo.
 */
const changeLockSchema = z
  .union([z.enum(SHIPPING_WAREHOUSE_CHANGE_LOCKS), z.string().transform(() => "NONE" as const)])
  .default("NONE");

/** BE `Options`: các kho xếp theo gợi ý (tốt nhất đầu danh sách — docs 17 §4.2 bước 2, C3) + kho đã chọn (nếu có). */
export const shippingWarehouseOptionsSchema = z.object({
  orderId: z.string(),
  chosenWarehouseId: z.string().nullish(),
  warehouses: z.array(shippingWarehouseOptionSchema).default([]),
  /** Vì sao chưa chọn / đổi kho được lúc này (BE xét theo thứ tự ORDER_STATUS → STOCK_HELD → PRODUCTION_ORDER_SENT). */
  changeLock: changeLockSchema,
  /**
   * Quyết định chủ dự án 2026-12-06: kho Sale chọn trên báo giá ("Kho dự kiến xuất") — phí đã tính theo kho này. Vắng khi
   * đơn không từ báo giá hoặc báo giá không có kho; có thể là kho đã ngừng hoạt động (không nằm trong `warehouses`).
   */
  quotedWarehouse: z
    .object({ warehouseId: z.string(), warehouseCode: z.string(), warehouseName: z.string() })
    .nullish(),
});

/** BE `LineCoverage`: một dòng hàng — cần, đã giữ, còn thiếu (thùng). */
export const shippingLineCoverageSchema = z.object({
  lineId: z.string(),
  sku: z.string(),
  cartons: cartonCount,
  heldCartons: cartonCount,
  shortCartons: cartonCount,
});

/** BE `BatchCoverage`: tình trạng giữ hàng của một đợt giao (đợt sớm nhất được giữ trước — docs 17 §4.2 bước 3). */
export const shippingBatchCoverageSchema = z.object({
  seq: z.number().int(),
  fullyHeld: z.boolean(),
  lines: z.array(shippingLineCoverageSchema).default([]),
});

/** BE `Coverage`: tình trạng giữ hàng của đơn ở kho xuất — cũng là kết quả của `PUT /orders/{id}/shipping-warehouse`. */
export const shippingCoverageSchema = z.object({
  orderId: z.string(),
  warehouseId: z.string().nullish(),
  warehouseCode: z.string().nullish(),
  /** Optional (BE#488): absent from an older BE, then the card shows the code only. */
  warehouseName: z.string().nullish(),
  fullyHeld: z.boolean(),
  lines: z.array(shippingLineCoverageSchema).default([]),
  batches: z.array(shippingBatchCoverageSchema).default([]),
  /** Mã Đơn sản xuất nháp bị huỷ vì đổi kho (kho mới không có đúng một xưởng nhận được) → lập lại; rỗng khi chỉ đọc. */
  cancelledProductionOrders: z.array(z.string()),
});

/** Input form: kho Điều phối chọn (BE `ChooseShippingWarehouseRequest.warehouseId`, bắt buộc). */
export const chooseShippingWarehouseSchema = z.object({
  warehouseId: z.string().min(1, "Chọn một kho xuất"),
});

export type ShippingLineAvailability = z.infer<typeof shippingLineAvailabilitySchema>;
export type ShippingUnprintableLine = z.infer<typeof shippingUnprintableLineSchema>;
export type ShippingWarehouseOption = z.infer<typeof shippingWarehouseOptionSchema>;
export type ShippingWarehouseOptions = z.infer<typeof shippingWarehouseOptionsSchema>;
export type ShippingLineCoverage = z.infer<typeof shippingLineCoverageSchema>;
export type ShippingBatchCoverage = z.infer<typeof shippingBatchCoverageSchema>;
export type ShippingCoverage = z.infer<typeof shippingCoverageSchema>;
export type ChooseShippingWarehouseValues = z.infer<typeof chooseShippingWarehouseSchema>;
