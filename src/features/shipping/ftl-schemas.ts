/**
 * Shipping — phần DTO của chuyến xe (một xe của kế hoạch xếp xe) dùng chung cho `LoadRowResponse`, `LoadResponse`
 * và `ManifestResponse`. Mọi trường khai `.nullish()`: BE bỏ null khỏi JSON.
 */

import { z } from "zod";

import { TRACKING_MILESTONES, UNLOAD_REASON_CODES } from "@/constants";

import { isoInstant, tolerantEnum } from "./schemas";

/** BE `UnloadReasonCode` — XE_HONG, SAI_XE, KIEN_KHONG_VUA, KHAC (SCRUM-474 UNLOAD-DESIGN điểm 7); tập đóng. */
export const unloadReasonCodeSchema = z.enum(UNLOAD_REASON_CODES);

/** Số tiền BE gửi dạng số JSON (`BigDecimal`) hoặc chuỗi (`details.orders[].amountDue`) → số. */
export const amountSchema = z.coerce.number().nonnegative();

/**
 * BE `LoadResponse.PendingUnload` — kiện còn nằm trên xe, phải quét dỡ xuống: của đơn đã huỷ (SCRUM-392, chặn bàn
 * giao) hoặc của xe đã huỷ có kiểm soát (SCRUM-474, kiện bị khoá; có `reasonCode`).
 */
export const pendingUnloadSchema = z.object({
  packageId: z.string(),
  /** `PKG-<số đơn>-<n>` — mã quét. */
  labelCode: z.string(),
  shipmentId: z.string().nullish(),
  shipmentCode: z.string().nullish(),
  reason: z.string().nullish(),
  requestedAt: isoInstant.nullish(),
  /** Chỉ có khi xe huỷ có kiểm soát; vắng = kiện của đơn đã huỷ. */
  reasonCode: unloadReasonCodeSchema.nullish(),
});

/**
 * BE `LoadResponse.HandoverWarning` (09 §4.2 bước 7): đơn trên xe chưa được phép đi — trả khi BẮT ĐẦU XẾP, không
 * chặn xếp; việc chặn nằm ở bước ký (BR-04). `reasonCode` là mã lỗi mà việc bàn giao riêng của đơn sẽ trả.
 */
export const handoverWarningSchema = z.object({
  orderId: z.string(),
  orderNumber: z.string(),
  reasonCode: z.string(),
  /** Mọi lý do đơn chưa được đi (BE gửi trong `LOAD_HANDOVER_BLOCKED` và trong cảnh báo khi xếp; `reasonCode` là lý do đầu). BE cũ chưa gửi → chỉ `reasonCode`. */
  reasonCodes: z.array(z.string()).nullish(),
  amountDue: amountSchema.nullish(),
  currency: z.string().nullish(),
  deliveryBatchSeq: z.number().int().nullish(),
});

/**
 * BE `LoadResponse.TrackingMilestone` (docs 09 §4.5, BR-51, BR-55; hợp đồng P4): một mốc hành trình của chuyến — rời kho
 * (`DEPARTED`), đã tới nơi một lô giao (`ARRIVED`, kèm `shipmentId` / `shipmentCode`), về kho (`RETURNED`); `recordedAt` /
 * `recordedByName` là lúc và người bấm (tài xế, hoặc Quản lý kho khi `enteredOnBehalf` — GT-16, kèm `note`). Mốc cũ
 * `PICKED_UP` / `IN_TRANSIT` (BE #569) chỉ đọc, giữ giờ bên vận chuyển báo: hợp đồng P4 gọi là `carrierReportedAt`, BE #569 gửi
 * `reportedAt` — đọc cả hai. Mã lạ → `UNKNOWN`.
 */
export const trackingMilestoneSchema = z.object({
  milestone: tolerantEnum(TRACKING_MILESTONES),
  shipmentId: z.string().nullish(),
  shipmentCode: z.string().nullish(),
  recordedAt: isoInstant.nullish(),
  recordedBy: z.string().nullish(),
  recordedByName: z.string().nullish(),
  enteredOnBehalf: z.boolean().nullish(),
  note: z.string().nullish(),
  carrierReportedAt: isoInstant.nullish(),
  reportedAt: isoInstant.nullish(),
});

/**
 * BE `LoadResponse.DocumentPack` (SPEC 04/12/2026 §4.3, BR-37): lần in gần nhất của bộ chứng từ bàn giao của xe — ai in, lúc
 * nào, nội dung chuyến còn khớp tờ giấy không (`current`), và các chứng từ phải tick khi bàn giao. `documents[].key` là
 * chuỗi gửi lại ở `confirmedDocuments` (`ISSUE_VOUCHER:<orderId>` / `MANIFEST` / `DELIVERY_NOTE:<shipmentId>` /
 * `LOADING_SHEET`); `kind` là phần đầu của khoá, `refCode` là mã nêu tên chứng từ trên màn (số phiếu, mã lô…).
 */
export const packDocumentSchema = z.object({
  key: z.string(),
  kind: z.string().nullish(),
  refCode: z.string().nullish(),
});
export const documentPackSchema = z.object({
  printId: z.string(),
  printedAt: isoInstant,
  printedBy: z.string().nullish(),
  printedByName: z.string().nullish(),
  current: z.boolean(),
  documents: z.array(packDocumentSchema),
});

/**
 * BE `LoadResponse.Vehicle` (NC-1b): loại xe của kế hoạch và thùng xe mà kế hoạch đã tính — chỉ đọc; muốn đổi thì "Đổi loại
 * xe" ở kế hoạch. Kích thước trong thùng (dài × rộng × cao) tính bằng mm, tải trọng bằng kg.
 */
export const loadVehicleSchema = z.object({
  typeId: z.string().nullish(),
  typeCode: z.string().nullish(),
  typeName: z.string().nullish(),
  kind: z.string().nullish(),
  boxLengthMm: z.number().int().nonnegative(),
  boxWidthMm: z.number().int().nonnegative(),
  boxHeightMm: z.number().int().nonnegative(),
  maxPayloadKg: z.number().nonnegative().nullish(),
});

/** Hợp đồng P2 `assignedVehicle`: xe của kho đã phân cho chuyến (null khi chưa phân / chuyến cũ). */
export const assignedVehicleSchema = z.object({
  vehicleId: z.string(),
  plate: z.string(),
});

/** Hợp đồng P2 `assignedDriver`: tài xế đã phân (tên, điện thoại đọc từ hồ sơ lúc phân). */
export const assignedDriverSchema = z.object({
  userId: z.string(),
  name: z.string().nullish(),
  phone: z.string().nullish(),
});

/**
 * Phân xe & tài xế (docs 09 BR-42, BR-49 — XR-2; hợp đồng P2): xe, tài xế, ai phân, lúc nào, ghi chú. Biển số / tên / điện thoại
 * tài xế còn được chụp lại vào `vehiclePlate` / `driverName` / `driverPhone` lúc phân (q2) — mọi chứng từ đọc từ đó.
 */
export const assignmentFields = {
  assignedVehicle: assignedVehicleSchema.nullish(),
  assignedDriver: assignedDriverSchema.nullish(),
  assignedAt: isoInstant.nullish(),
  assignedBy: z.string().nullish(),
  assignedByName: z.string().nullish(),
  assignmentNote: z.string().nullish(),
};

/**
 * `LoadRowResponse`: kế hoạch của xe, số thứ tự xe, phân xe; `waybillNo` chỉ còn ở chuyến cũ (trước XR-2 — `code` là mã chuyến
 * BR-24).
 */
export const ftlRowFields = {
  loadPlanId: z.string().nullish(),
  loadPlanCode: z.string().nullish(),
  vehicleSeq: z.number().int().nullish(),
  waybillNo: z.string().nullish(),
  ...assignmentFields,
};

/**
 * `LoadResponse`: thêm thông tin đặt xe cũ (chỉ đọc, chuyến trước XR-2), kiện cần dỡ, cảnh báo bàn giao, mốc hành trình, bộ
 * chứng từ và cờ "huỷ xe đã đặt ở ngoài" (chuyến cũ).
 */
export const ftlLoadFields = {
  ...ftlRowFields,
  vehicleTypeCode: z.string().nullish(),
  bookedAt: isoInstant.nullish(),
  bookedBy: z.string().nullish(),
  bookedByName: z.string().nullish(),
  bookingCancelledAt: isoInstant.nullish(),
  bookingCancelReason: z.string().nullish(),
  pendingUnloads: z.array(pendingUnloadSchema).nullish(),
  /** Mã lý do huỷ có kiểm soát (SCRUM-474); `cancelReason` là ghi chú. Vắng với mọi cách huỷ khác. */
  cancelReasonCode: unloadReasonCodeSchema.nullish(),
  /**
   * Xe huỷ có kiểm soát: chuyến PLANNED đang thay nó (cùng xe của kế hoạch, cùng sơ đồ). Vắng khi không có chuyến thay thế
   * (huỷ cả kế hoạch, hoặc xe không còn gì để chở) và ở mọi chuyến khác.
   */
  replacementLoadId: z.string().nullish(),
  replacementLoadCode: z.string().nullish(),
  /** Xe của kế hoạch (loại xe, kích thước thùng, tải trọng) — chỉ đọc (NC-1b); BE cũ: vắng. */
  vehicle: loadVehicleSchema.nullish(),
  /** Ghi chú của lần đặt xe (NC-1); vắng khi không có. */
  bookingNote: z.string().nullish(),
  /** Chuyến CANCELLED sau khi đã đặt xe: BE #569 — phải tự huỷ đặt xe với bên vận chuyển, ngoài hệ thống. */
  carrierBookingToCancel: z.boolean().nullish(),
  /** Mốc hành trình, cũ nhất trước; BE trả mảng rỗng khi chưa có (BE cũ: vắng). */
  trackingMilestones: z.array(trackingMilestoneSchema).nullish(),
  /** Về kho (COMPLETED, BR-55): lúc, người bấm, và cờ Quản lý kho nhập thay (GT-16). */
  completedAt: isoInstant.nullish(),
  completedByName: z.string().nullish(),
  completedOnBehalf: z.boolean().nullish(),
  /** BE tính lại ở mỗi lần đọc chuyến đã phân xe (ASSIGNED, và LOADING cũ) khi còn đơn chưa được phép đi (BE bỏ khi rỗng). */
  handoverWarnings: z.array(handoverWarningSchema).nullish(),
  /** Lần in gần nhất của bộ chứng từ bàn giao; null / vắng khi chưa in (BE cũ: vắng). */
  documentPack: documentPackSchema.nullish(),
  /**
   * Chuyến còn thiếu gì để in bộ chứng từ: `REPRINT` (thùng cần in lại nhãn); ASSUMPTION (hợp đồng P2 chưa nêu) `DRIVER_NOT_ELIGIBLE`
   * khi tài xế đã phân không còn hợp lệ; mã cũ (`DRIVER` / `PLATE` / `WAYBILL`) và mã lạ FE bỏ qua — chưa phân xe FE tự suy.
   */
  missingForPack: z.array(z.string()).nullish(),
};

/** `ManifestResponse`: biên bản theo xe (BR-15) — chỉ kiện kế hoạch xếp lên xe. */
export const ftlManifestFields = {
  loadPlanCode: z.string().nullish(),
  vehicleSeq: z.number().int().nullish(),
  vehicleTypeCode: z.string().nullish(),
  /** Chỉ còn ở chuyến cũ; mã in mã vạch là `loadCode` (mã chuyến, BR-24). */
  waybillNo: z.string().nullish(),
};
