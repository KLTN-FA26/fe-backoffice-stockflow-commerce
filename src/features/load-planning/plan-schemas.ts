/**
 * Kế hoạch xếp xe (BE PR #161 `LoadPlanController`, record `LoadPlans.*`) — DTO trả về, parse tại biên API. Những gì
 * một kế hoạch mới được chọn từ (lô chờ xếp, loại xe, công tắc ghép đơn) ở `plan-choice-schemas.ts`.
 * BE `default-property-inclusion: non_null`: trường chưa có bị BỎ khỏi JSON → `.nullish()`; mảng luôn có mặt.
 * Mọi chiều dài là mm, khối lượng kg (BigDecimal → số JSON, nhận cả chuỗi số).
 */

import { z } from "zod";

import {
  LOAD_PLAN_SELECTION_MODES,
  LOAD_PLAN_STATUSES,
  LOAD_PLAN_UNPLACED_REASONS,
  UNLOAD_REASON_CODES,
  VEHICLE_TYPE_KINDS,
  VEHICLE_TYPE_STATUSES,
} from "@/constants";
import { bePageSchema } from "@/lib/api/page-schema";

import { LayoutSchema } from "./schemas";

/** BE `UnloadReasonCode` (SCRUM-474 UNLOAD-DESIGN điểm 7): XE_HONG, SAI_XE, KIEN_KHONG_VUA, KHAC. */
const unloadReasonCodeSchema = z.enum(UNLOAD_REASON_CODES);

/** `ridesWithShipmentIds` (D58 §2.H): rỗng nếu không ràng buộc; vắng (BE cũ) → rỗng. */
export const beRidesWithSchema = z
  .array(z.string())
  .nullish()
  .transform((ids) => ids ?? []);

export const beDecimal = z.union([z.number(), z.string()]).transform(Number).pipe(z.number());

/** `LoadPlans.ParcelView`: kiện kèm xe đã xếp (`vehicleSeq`) hoặc lý do chưa xếp (`unplacedReason`). */
export const beParcelSchema = z.object({
  packageId: z.string(),
  labelCode: z.string(),
  /** LPN của thùng — mã kiện hiện chính (docs 08 §4.3 bước 6); BE cũ chưa trả thì vắng. */
  lpn: z.string().nullish(),
  shipmentId: z.string(),
  shipmentCode: z.string().nullish(),
  /** SKU; kiện của bộ là `SKU n/N`, kiện hỗn hợp là `SKU1 + SKU2`. */
  partName: z.string(),
  lengthMm: z.number().int(),
  widthMm: z.number().int(),
  heightMm: z.number().int(),
  weightKg: beDecimal,
  rotatable: z.boolean(),
  kitGroupId: z.string().nullish(),
  kitPartNo: z.number().int().nullish(),
  kitPartCount: z.number().int().nullish(),
  vehicleSeq: z.number().int().nullish(),
  unplacedReason: z.enum(LOAD_PLAN_UNPLACED_REASONS).nullish(),
  /** Dòng đơn của kiện (một thùng một dòng); vắng khi kiện chứa nhiều dòng / BE cũ. */
  orderLineId: z.string().nullish(),
  /** Hàng chèn của kế hoạch "Ưu tiên + hàng chèn" (RTM-LPGROUP). */
  fill: z.boolean().optional(),
  /** Tên sản phẩm cạnh SKU (BE PR #488); kiện hỗn hợp nối " + " theo thứ tự `partName`; vắng khi chưa rõ / BE cũ. */
  productName: z.string().nullish(),
});

/** `LoadPlans.PlanRow`. */
export const bePlanRowSchema = z.object({
  loadPlanId: z.string(),
  code: z.string(),
  warehouseId: z.string(),
  /** Mã + tên kho (#286) — đọc được cả khi không có quyền danh mục kho; BE cũ chưa trả thì vắng. */
  warehouseCode: z.string().nullish(),
  warehouseName: z.string().nullish(),
  status: z.enum(LOAD_PLAN_STATUSES),
  selectionMode: z.enum(LOAD_PLAN_SELECTION_MODES),
  shipmentCount: z.number().int(),
  packageCount: z.number().int(),
  vehicleCount: z.number().int(),
  unplacedCount: z.number().int(),
  createdAt: z.string(),
  calculatedAt: z.string().nullish(),
  confirmedAt: z.string().nullish(),
  version: z.number().int(),
});

export const bePlanRowPageSchema = bePageSchema(bePlanRowSchema);

const beVehicleTypeChoiceSchema = z.object({
  vehicleTypeId: z.string(),
  code: z.string(),
  name: z.string(),
  kind: z.enum(VEHICLE_TYPE_KINDS),
  availableCount: z.number().int(),
  status: z.enum(VEHICLE_TYPE_STATUSES),
});

const beShipmentInPlanSchema = z.object({
  shipmentId: z.string(),
  code: z.string(),
  orderId: z.string(),
  orderNumber: z.string().nullish(),
  allowPartialShipment: z.boolean(),
  packageCount: z.number().int(),
  ridesWithShipmentIds: beRidesWithSchema,
});

/** Chuyến xe (dispatch load) mà một xe đã chốt trở thành; PLANNED tới khi PR E đặt xe. */
const beLoadRefSchema = z.object({
  loadId: z.string(),
  code: z.string(),
  status: z.string(),
});

/** `LoadPlans.VehicleSummary`; `needsRecalculation`: bị bỏ kiện (đơn bị huỷ), cần tính lại trước khi chốt. */
export const beVehicleSummarySchema = z.object({
  seq: z.number().int(),
  loadPlanVehicleId: z.string(),
  vehicleTypeId: z.string(),
  code: z.string(),
  packageCount: z.number().int(),
  usedVolumeMm3: z.number(),
  usedWeightKg: beDecimal,
  volumeFillPct: beDecimal,
  weightFillPct: beDecimal,
  load: beLoadRefSchema.nullish(),
  needsRecalculation: z.boolean().default(false),
});

const beAcknowledgementSchema = z.object({
  at: z.string(),
  by: z.string().nullish(),
  note: z.string().nullish(),
});

/**
 * `LoadPlans.PendingUnload`: kiện còn phải quét dỡ khỏi xe của kế hoạch — của đơn đã huỷ khi xe đang xếp (không có `reasonCode`)
 * hoặc của xe đã huỷ có kiểm soát (SCRUM-474, có `reasonCode`); bị khoá tới khi dỡ. `loadId` là chuyến cần quét dỡ (`POST /loads/{loadId}/unloads`); `shipmentCode` là mã lô.
 */
export const bePlanPendingUnloadSchema = z.object({
  loadId: z.string(),
  loadCode: z.string(),
  vehicleSeq: z.number().int().nullish(),
  packageId: z.string(),
  labelCode: z.string(),
  shipmentId: z.string().nullish(),
  shipmentCode: z.string().nullish(),
  reasonCode: unloadReasonCodeSchema.nullish(),
  reason: z.string().nullish(),
  requestedAt: z.string().nullish(),
});

/** `LoadPlans.PlanDetail`. `version` gửi lại ở mọi thay đổi (409 OPTIMISTIC_LOCK nếu đã đổi). */
export const bePlanDetailSchema = z.object({
  loadPlanId: z.string(),
  code: z.string(),
  warehouseId: z.string(),
  /** Mã + tên kho (#286) — đọc được cả khi không có quyền danh mục kho; BE cũ chưa trả thì vắng. */
  warehouseCode: z.string().nullish(),
  warehouseName: z.string().nullish(),
  selectionMode: z.enum(LOAD_PLAN_SELECTION_MODES),
  status: z.enum(LOAD_PLAN_STATUSES),
  note: z.string().nullish(),
  vehicleTypes: z.array(beVehicleTypeChoiceSchema),
  shipments: z.array(beShipmentInPlanSchema),
  vehicles: z.array(beVehicleSummarySchema),
  packages: z.array(beParcelSchema),
  packageCount: z.number().int(),
  placedCount: z.number().int(),
  unplacedCount: z.number().int(),
  unplacedAcknowledgement: beAcknowledgementSchema.nullish(),
  calculatedAt: z.string().nullish(),
  /** Siêu dữ liệu solver (thuật toán, số xe tối thiểu, hết thời gian…) — chỉ để tham khảo. */
  solverMeta: z.record(z.string(), z.unknown()).nullish(),
  confirmedAt: z.string().nullish(),
  reopenedAt: z.string().nullish(),
  reopenReason: z.string().nullish(),
  dispatchedAt: z.string().nullish(),
  cancelledAt: z.string().nullish(),
  cancelReason: z.string().nullish(),
  /** Mã lý do khi huỷ có kiểm soát (SCRUM-474); `cancelReason` là ghi chú. */
  cancelReasonCode: unloadReasonCodeSchema.nullish(),
  /** Kiện còn phải dỡ khỏi xe (đơn đã huỷ hoặc xe đã huỷ có kiểm soát); vắng = không có. */
  pendingUnloads: z.array(bePlanPendingUnloadSchema).nullish(),
  /**
   * Kế hoạch hoặc một xe của nó từng bị huỷ có kiểm soát (SCRUM-474 UNLOAD-REOPEN): coi như "đã bắt đầu xếp hàng" mãi mãi —
   * không mở lại, không huỷ thường (BE 409 LOAD_PLAN_CONTROLLED_CANCELLED). Vắng = false.
   */
  controlledCancelled: z.boolean().default(false),
  /**
   * VC-13: công tắc ghép đơn chụp lại lúc lập kế hoạch (§1.11) — false = kế hoạch chỉ một khách tới một địa chỉ. Kế hoạch
   * lập trước khi có công tắc: true. Vắng ở BE cũ → coi như cho ghép (như trước).
   */
  consolidationAllowed: z.boolean().nullish(),
  createdAt: z.string(),
  version: z.number().int(),
});

/** `GET load-plans/{id}/layouts`: Layout của từng xe theo `seq`. */
export const beLayoutListSchema = z.array(LayoutSchema);

/** `LoadPlans.Preview` (XEP-THU): kết quả tính xếp xe chưa lưu. `plan.version` = `baseVersion`; id xe trong `plan` là id tạm. */
export const bePlanPreviewSchema = z.object({
  previewId: z.string(),
  kind: z.enum(["PLAN", "PLAN_WITH_INPUTS", "VEHICLE"]),
  /** Chỉ có với `kind = VEHICLE`. */
  vehicleSeq: z.number().int().nullish(),
  baseVersion: z.number().int(),
  expiresAt: z.string(),
  plan: bePlanDetailSchema,
  layouts: beLayoutListSchema,
});
