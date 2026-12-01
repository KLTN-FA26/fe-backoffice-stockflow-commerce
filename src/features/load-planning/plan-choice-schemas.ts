/**
 * Những gì một kế hoạch xếp xe mới được chọn từ — lô chờ xếp (BE `LoadPlans.CandidateShipment`), loại xe cho ô chọn và
 * công tắc ghép đơn (S4, VC-13) — tách khỏi `plan-schemas.ts`. DTO trả về, parse tại biên API; BE `non_null` → trường
 * chưa có là `.nullish()`.
 */

import { z } from "zod";

import { VEHICLE_TYPE_KINDS, VEHICLE_TYPE_STATUSES } from "@/constants";
import { bePageSchema } from "@/lib/api/page-schema";

import { beDecimal, beParcelSchema, beRidesWithSchema } from "./plan-schemas";

/**
 * `LoadPlans.CandidateShipment`: lô giao nguyên xe chờ xuất, nguyên lô (LP-5). BE vẫn trả `sourceType` (luôn `ORDER` từ
 * khi bỏ chuyển kho liên kho) — FE không đọc nên không khai báo.
 */
export const beCandidateShipmentSchema = z.object({
  shipmentId: z.string(),
  code: z.string(),
  orderId: z.string(),
  /** Vắng khi BE không tra được đơn của lô. */
  orderNumber: z.string().nullish(),
  allowPartialShipment: z.boolean(),
  readyAt: z.string().nullish(),
  packageCount: z.number().int(),
  /** Kiện của lô mà kế hoạch khác đang giữ (chỉ xảy ra sau khi một kế hoạch để lại kiện). */
  packagesInOtherPlans: z.number().int(),
  /** Tên khách và tỉnh giao của lô (BE PR #488); vắng khi BE cũ — màn chỉ hiện khi có. */
  customerName: z.string().nullish(),
  deliveryProvinceName: z.string().nullish(),
  /**
   * VC-13 (HOP-DONG-API §1.11, §3.4 F11): khách, khoá giao (khách + phường + tỉnh + địa chỉ chuẩn hoá) và địa chỉ giao đọc
   * được. Khi tắt ghép đơn, một kế hoạch chỉ gồm lô cùng khoá giao. Vắng ở BE cũ → không khoá được, BE vẫn chặn.
   */
  customerId: z.string().nullish(),
  deliveryKey: z.string().nullish(),
  deliveryAddressLine: z.string().nullish(),
  weightKg: beDecimal,
  volumeMm3: z.number(),
  packages: z.array(beParcelSchema),
  /** D58 §2.H: lô phải đi cùng (hàng giao lại ↔ lô của đợt); vắng / BE cũ → không ràng buộc. */
  ridesWithShipmentIds: beRidesWithSchema,
});

export const beCandidateListSchema = z.array(beCandidateShipmentSchema);

/** S4 `ConsolidationSettingResponse` — màn lập kế hoạch chỉ cần giá trị hiện tại của công tắc (VC-13). */
export const beConsolidationSettingSchema = z.object({
  consolidationAllowed: z.boolean(),
});

/** Loại xe cho ô chọn (GET /fulfillment/vehicle-types, đủ trường FE cần để chọn). */
export const beVehicleTypeOptionSchema = z.object({
  vehicleTypeId: z.string(),
  code: z.string(),
  name: z.string(),
  kind: z.enum(VEHICLE_TYPE_KINDS),
  innerLengthMm: z.number().int(),
  innerWidthMm: z.number().int(),
  innerHeightMm: z.number().int(),
  maxPayloadKg: beDecimal,
  /** Cửa thùng (LP3-DOOR): vắng = không giới hạn; trình soạn xếp tay dùng để kiểm trước vế cửa. */
  doorWidthMm: z.number().int().nullish(),
  doorHeightMm: z.number().int().nullish(),
  availableCount: z.number().int(),
  status: z.enum(VEHICLE_TYPE_STATUSES),
});

export const beVehicleTypeOptionPageSchema = bePageSchema(beVehicleTypeOptionSchema);
