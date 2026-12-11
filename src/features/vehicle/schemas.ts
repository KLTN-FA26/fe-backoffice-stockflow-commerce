/**
 * Xe của công ty theo kho (docs 09 BR-48, open-questions XR-1; BE `VehicleController`) — DTO trả về, parse tại biên API.
 * BE `default-property-inclusion: non_null`: trường null thì vắng mặt → `.nullish()`.
 */

import { z } from "zod";

import { VEHICLE_CHANGE_KINDS, VEHICLE_STATUSES, VEHICLE_TYPE_KINDS } from "@/constants";
import { bePageSchema } from "@/lib/api/page-schema";

/** BE `VehicleResponse`: tên loại xe và kho đi kèm để bảng không phải tra hai danh mục. */
export const beVehicleSchema = z.object({
  vehicleId: z.string(),
  /** Biển số như ghi trên xe, BE viết hoa. */
  plate: z.string(),
  vehicleTypeId: z.string(),
  vehicleTypeCode: z.string().nullish(),
  vehicleTypeName: z.string().nullish(),
  vehicleTypeKind: z.enum(VEHICLE_TYPE_KINDS).nullish(),
  warehouseId: z.string(),
  warehouseCode: z.string().nullish(),
  warehouseName: z.string().nullish(),
  status: z.enum(VEHICLE_STATUSES),
  note: z.string().nullish(),
  /** Gửi lại khi sửa (409 OPTIMISTIC_LOCK nếu đã đổi). */
  version: z.number().int(),
  createdAt: z.string().nullish(),
  lastModifiedAt: z.string().nullish(),
});

export const beVehiclePageSchema = bePageSchema(beVehicleSchema);

/** BE `VehicleChangeResponse`: xe sau thay đổi; `fromWarehouse*` và `reason` chỉ có khi chuyển kho (BR-48). */
export const beVehicleChangeSchema = z.object({
  changeId: z.string(),
  kind: z.enum(VEHICLE_CHANGE_KINDS),
  plate: z.string(),
  vehicleTypeCode: z.string().nullish(),
  warehouseId: z.string(),
  warehouseCode: z.string().nullish(),
  fromWarehouseId: z.string().nullish(),
  fromWarehouseCode: z.string().nullish(),
  status: z.enum(VEHICLE_STATUSES),
  note: z.string().nullish(),
  reason: z.string().nullish(),
  changedBy: z.string().nullish(),
  changedAt: z.string().nullish(),
});

export const beVehicleChangeListSchema = z.array(beVehicleChangeSchema);

/** BE `VehicleFleetRowResponse`: số xe của một loại tại một kho, theo trạng thái — "kho nào có xe nào". */
export const beFleetRowSchema = z.object({
  warehouseId: z.string(),
  warehouseCode: z.string().nullish(),
  warehouseName: z.string().nullish(),
  vehicleTypeId: z.string(),
  vehicleTypeCode: z.string().nullish(),
  vehicleTypeName: z.string().nullish(),
  vehicleTypeKind: z.enum(VEHICLE_TYPE_KINDS).nullish(),
  available: z.number().int(),
  maintenance: z.number().int(),
  inactive: z.number().int(),
});

export const beFleetSchema = z.array(beFleetRowSchema);
