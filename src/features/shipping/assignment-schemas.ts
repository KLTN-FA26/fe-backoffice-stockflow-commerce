/**
 * Shipping — DTO phân xe & tài xế cho chuyến (hợp đồng P2 `P2-api-contract.md`; docs 09 §4.2 bước 6, BR-42, BR-49 — XR-2):
 * ứng viên của form phân xe (`AssignmentOptionsResponse`) và lịch sử phân / bỏ phân (`LoadAssignmentResponse`). Không `.strict()`:
 * BE thêm trường là "additive"; trường tuỳ chọn khai `.nullish()` vì BE bỏ null khỏi JSON.
 */

import { z } from "zod";

import { LOAD_ASSIGNMENT_ACTIONS } from "@/constants";

import { isoInstant, tolerantEnum } from "./schemas";

/** Loại xe của kế hoạch — chỉ đọc trên form (BR-42): kích thước thùng (mm) và tải trọng (kg). */
export const assignmentVehicleTypeSchema = z.object({
  typeId: z.string().nullish(),
  typeCode: z.string().nullish(),
  typeName: z.string().nullish(),
  kind: z.string().nullish(),
  boxLengthMm: z.number().int().nonnegative(),
  boxWidthMm: z.number().int().nonnegative(),
  boxHeightMm: z.number().int().nonnegative(),
  maxPayloadKg: z.number().nonnegative().nullish(),
});

/**
 * Xe ứng viên: đúng loại, cùng kho, `AVAILABLE`. Đang ở chuyến ASSIGNED / DISPATCHED khác thì có `busyLoadId` / `busyLoadCode`
 * (BR-49: hiện mờ "Đang ở chuyến …", không chọn được).
 */
export const vehicleCandidateSchema = z.object({
  vehicleId: z.string(),
  plate: z.string(),
  status: z.string().nullish(),
  busyLoadId: z.string().nullish(),
  busyLoadCode: z.string().nullish(),
});

/** Tài xế ứng viên: hồ sơ ACTIVE cùng kho, không lệch kho, tài khoản active; bận như xe (BR-49). */
export const driverCandidateSchema = z.object({
  userId: z.string(),
  name: z.string(),
  phone: z.string().nullish(),
  licenseClass: z.string().nullish(),
  busyLoadId: z.string().nullish(),
  busyLoadCode: z.string().nullish(),
});

/** BE `AssignmentOptionsResponse` (`GET /loads/{id}/assignment-options`). */
export const assignmentOptionsSchema = z.object({
  vehicleType: assignmentVehicleTypeSchema.nullish(),
  vehicles: z.array(vehicleCandidateSchema),
  drivers: z.array(driverCandidateSchema),
});

/** BE `LoadAssignmentResponse` — một lần phân xe / bỏ phân xe (mới nhất trước); `action` lạ → UNKNOWN. */
export const loadAssignmentSchema = z.object({
  id: z.string(),
  action: tolerantEnum(LOAD_ASSIGNMENT_ACTIONS),
  vehicleId: z.string().nullish(),
  vehiclePlate: z.string().nullish(),
  driverUserId: z.string().nullish(),
  driverName: z.string().nullish(),
  driverPhone: z.string().nullish(),
  note: z.string().nullish(),
  reason: z.string().nullish(),
  actedBy: z.string(),
  actedByName: z.string().nullish(),
  actedAt: isoInstant,
});

export const loadAssignmentListSchema = z.array(loadAssignmentSchema);
