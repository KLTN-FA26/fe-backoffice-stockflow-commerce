/**
 * Shipping — bảng giá tham khảo của hãng khi đặt xe qua API (BE `CarrierEstimateResponse`,
 * `GET /fulfillment/loads/{id}/carrier-estimate`; kltn-docs 09 BR-30). Giá chỉ để tham khảo: không bao giờ là giá đặt xe
 * hay phí vận chuyển của khách (14 BR-20). BE bỏ field null khỏi JSON nên field tuỳ chọn khai `.nullish()`.
 */

import { z } from "zod";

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
});

export const beCarrierEstimateSchema = z.object({
  takenAt: z.string(),
  available: z.boolean(),
  reasonCode: z.string().nullish(),
  reason: z.string().nullish(),
  plannedVehicleTypeId: z.string().nullish(),
  rows: z.array(beCarrierEstimateRowSchema),
});

export type CarrierEstimate = z.infer<typeof beCarrierEstimateSchema>;
export type CarrierEstimateRow = z.infer<typeof beCarrierEstimateRowSchema>;
