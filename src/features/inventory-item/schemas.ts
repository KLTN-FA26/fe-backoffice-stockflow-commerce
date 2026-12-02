/**
 * Hồ sơ hàng tồn — hợp đồng BE `InventoryItemController` (`/inventory/items`). Hồ sơ chỉ còn logistics:
 * không chính sách tồn để cấu hình — mọi SKU theo dõi theo lô, không serial, xuất FIFO, không hạn dùng
 * (kltn-docs 01 §3 "Chính sách tồn", BR-17; BE team plan 5-5), không điều kiện lưu kho / cờ QC / ký nhận.
 */

import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";

/* ── DTO ─────────────────────────────────────────────────────────────── */

/**
 * Khách sở hữu SKU riêng (BE #571) — nhãn định danh, đọc chỉ với `inventory-inventory-items:READ`. Null khi mã là
 * biến thể danh mục (không thuộc khách nào). Mã khách = mã số thuế, hoặc "KH" + 8 ký tự id.
 */
const skuOwnerDtoShape = {
  customerSkuId: z.string().nullish(),
  ownerCustomerId: z.string().nullish(),
  ownerCustomerName: z.string().nullish(),
  ownerCustomerCode: z.string().nullish(),
};

/** Kho đang có hàng của SKU (BE `InventoryItemWarehouse`): mã kho (prefix), tên — null khi kho đã ngừng. */
export const inventoryItemWarehouseDtoSchema = z.object({
  code: z.string(),
  name: z.string().nullish(),
  onHand: z.number().int(),
  atp: z.number().int(),
});

/**
 * BE `InventoryItemSummaryResponse` — dòng danh sách (BE #555). Số tồn là tổng các mức tồn của SKU trên các kho người
 * xem thấy (hoặc chỉ kho `warehouse`), tính theo đơn vị tính và theo thùng nguyên. Người không có
 * `inventory-stock-items:READ` nhận MỌI số tồn = null — null không phải 0, UI phải hiện "—".
 */
export const inventoryItemSummaryDtoSchema = z.object({
  id: z.string(),
  sku: z.string(),
  unitOfMeasure: z.string(),
  barcode: z.string().nullish(),
  productName: z.string().nullish(),
  /** Tên SKU riêng của khách, hoặc tên biến thể trong danh mục. */
  variantName: z.string().nullish(),
  variantStatus: z.string().nullish(),
  ...skuOwnerDtoShape,
  /** Mọi đơn vị đang trong kho, bất kể trạng thái. */
  onHand: z.number().int().nullish(),
  /** Đơn vị ở trạng thái AVAILABLE, trước khi trừ giữ chỗ. */
  available: z.number().int().nullish(),
  /** Đang giữ, chưa phân bổ. */
  reserved: z.number().int().nullish(),
  /** Đã phân bổ để lấy hàng. */
  allocated: z.number().int().nullish(),
  /** Có thể hứa bán (ATP), không vượt phần còn lại toàn hệ thống. */
  atp: z.number().int().nullish(),
  onHandCartons: z.number().int().nullish(),
  availableCartons: z.number().int().nullish(),
  atpCartons: z.number().int().nullish(),
  /** Số đơn vị theo trạng thái tồn — chỉ trạng thái có hàng. */
  byStatus: z.record(z.string(), z.number().int()).nullish(),
  warehouses: z.array(inventoryItemWarehouseDtoSchema).nullish(),
  lotCount: z.number().int().nullish(),
  /** Ngày nhận (FIFO) của thùng cũ nhất còn trong kho. */
  oldestLotReceivedAt: z.string().nullish(),
  lastMovementAt: z.string().nullish(),
  lastOutboundAt: z.string().nullish(),
});

export const inventoryItemPageSchema = bePageSchema(inventoryItemSummaryDtoSchema);

/**
 * BE `InventoryItemResponse.Logistics`. Hồ sơ không còn số đo riêng (BE #396, V20261215000100; docs 01 §3, BR-03,
 * C21 chốt 2026-11-22): kích thước và khối lượng là của thùng, nằm ở quy cách thùng (đơn vị quy đổi).
 * Cờ cho phép xoay thùng cũng không còn ở đây: BE #490 (quyết định Q9) đưa nó về quy cách gốc (`VariantResponse`).
 * Không `.strict()` — BE cũ còn trả số đo / `rotatable` thì zod bỏ qua, một bản FE chạy với cả hai bản BE.
 */
export const itemLogisticsDtoSchema = z.object({
  unitOfMeasure: z.string(),
  barcode: z.string().nullish(),
});

/** BE `InventoryItemResponse` — `version` gửi lại khi PUT logistics. */
export const inventoryItemDtoSchema = z.object({
  id: z.string(),
  sku: z.string(),
  version: z.number().int(),
  logistics: itemLogisticsDtoSchema,
  /** BE #571: sản phẩm / tên SKU như dòng danh sách, và khách sở hữu. */
  productId: z.string().nullish(),
  productName: z.string().nullish(),
  variantName: z.string().nullish(),
  ...skuOwnerDtoShape,
});
