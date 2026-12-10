/**
 * Form khai báo / sửa xe và form chuyển kho — phản chiếu `VehicleRequest`, `VehicleUpdateRequest`,
 * `VehicleTransferRequest` của BE (docs 09 BR-48, XR-1). Backend phải re-check mọi rule dưới đây.
 */

import { z } from "zod";

import {
  VEHICLE_FIELD_MESSAGES as MSG,
  VEHICLE_LIMITS as LIMITS,
  VEHICLE_STATUSES,
} from "@/constants";

/** Biển số như ghi trên xe (BE `VehicleService.PLATE`): chữ, số, dấu cách, chấm, gạch ngang. */
const PLATE_SHAPE = new RegExp(
  `^[A-Za-z0-9][A-Za-z0-9 .-]{${LIMITS.plateMin - 1},${LIMITS.plateMax - 1}}$`,
);

/** Phần chữ và số của biển số — khoá chống trùng của BE (`uk_vehicle_plate_key`): "29C-123.45" là "29C12345". */
export function plateKeyOf(plate: string): string {
  return plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

const optionalText = (message: string) =>
  z
    .string()
    .trim()
    .max(LIMITS.textMax, message)
    .transform((v) => (v === "" ? undefined : v));

export const vehicleFormSchema = z.object({
  // BR-48: biển số duy nhất — so trên chữ và số; trùng thì BE trả 409 VEHICLE_PLATE_TAKEN
  plate: z
    .string()
    .trim()
    .min(1, MSG.plateRequired)
    .regex(PLATE_SHAPE, MSG.plateShape)
    .refine((v) => {
      const key = plateKeyOf(v).length;
      return key >= LIMITS.plateKeyMin && key <= LIMITS.plateKeyMax;
    }, MSG.plateKeyLength)
    .transform((v) => v.replace(/\s+/g, " ").toUpperCase()),
  vehicleTypeId: z.string().min(1, MSG.typeRequired),
  // BR-48: xe thuộc một kho; Quản lý kho chỉ khai báo cho kho mình (BE re-check OUT_OF_DATA_SCOPE)
  warehouseId: z.string().min(1, MSG.warehouseRequired),
  status: z.enum(VEHICLE_STATUSES),
  note: optionalText(MSG.noteTooLong),
});

export type VehicleFormInput = z.input<typeof vehicleFormSchema>;
export type VehicleFormValues = z.output<typeof vehicleFormSchema>;

/** Chuyển kho một bước (chốt 10/12/2026): kho đích khác kho hiện tại, bắt buộc lý do. */
export function vehicleTransferSchema(currentWarehouseId: string) {
  return z.object({
    toWarehouseId: z
      .string()
      .min(1, MSG.warehouseRequired)
      .refine((v) => v !== currentWarehouseId, MSG.sameWarehouse),
    reason: z.string().trim().min(1, MSG.reasonRequired).max(LIMITS.textMax, MSG.reasonTooLong),
  });
}

export type VehicleTransferInput = z.input<ReturnType<typeof vehicleTransferSchema>>;
