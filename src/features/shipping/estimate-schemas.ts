/**
 * Shipping — bảng giá tham khảo của hãng khi đặt xe qua API (BE `CarrierEstimateResponse`,
 * `GET /fulfillment/loads/{id}/carrier-estimate`; kltn-docs 09 BR-30). Giá không bao giờ là phí vận chuyển của khách
 * (14 BR-20). Từ VC-11 (HOP-DONG-API §3.4 F2) giá của loại xe đã xếp là giá đặt được lưu, so với ngân sách chuyến: mỗi
 * dòng có giá chưa VAT và cờ cần duyệt, cả bảng có `freight` (= F3). BE bỏ field null khỏi JSON nên field tuỳ chọn khai
 * `.nullish()`.
 */

import { z } from "zod";

import { freightBudgetSchema } from "./freight-schemas";

export const beCarrierEstimateRowSchema = z.object({
  vehicleTypeId: z.string(),
  vehicleTypeCode: z.string().nullish(),
  vehicleTypeName: z.string().nullish(),
  serviceCode: z.string(),
  /** 09 BR-30: loại xe theo kế hoạch xếp xe — loại được đặt; các dòng khác chỉ để so sánh. */
  planned: z.boolean(),
  totalPrice: z.number().nullish(),
  distanceFee: z.number().nullish(),
  requestFee: z.number().nullish(),
  stopFee: z.number().nullish(),
  vatFee: z.number().nullish(),
  discount: z.number().nullish(),
  /** Đơn vị theo hãng — tài liệu Ahamove không ghi đơn vị. */
  distance: z.number().nullish(),
  duration: z.number().nullish(),
  refusalCode: z.string().nullish(),
  /** Lý do bằng tiếng Việt, nói ai sửa (BE `carrier.refusal.*`). */
  refusal: z.string().nullish(),
  refusalDetail: z.string().nullish(),
  /** F2: `totalPrice − vatFee` — giá dùng để so với ngân sách chuyến (§1.10, O-4: thiếu VAT tính 0). */
  priceExclVat: z.number().nullish(),
  /** F2: giá này từ ngưỡng trở lên so với ngân sách chuyến → cần Quản lý kinh doanh duyệt (VC-12). */
  needsApproval: z.boolean().nullish(),
});

export const beCarrierEstimateSchema = z.object({
  takenAt: z.string(),
  available: z.boolean(),
  reasonCode: z.string().nullish(),
  reason: z.string().nullish(),
  plannedVehicleTypeId: z.string().nullish(),
  rows: z.array(beCarrierEstimateRowSchema),
  /** F2: ngân sách chuyến (VC-11); vắng ở BE cũ. */
  freight: freightBudgetSchema.nullish(),
});

export type CarrierEstimate = z.infer<typeof beCarrierEstimateSchema>;
export type CarrierEstimateRow = z.infer<typeof beCarrierEstimateRowSchema>;
