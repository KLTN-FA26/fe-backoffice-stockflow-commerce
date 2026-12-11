import type { z } from "zod";

import type { VehicleFormValues } from "./input-schemas";
import type { beFleetRowSchema, beVehicleChangeSchema, beVehicleSchema } from "./schemas";

export type Vehicle = z.infer<typeof beVehicleSchema>;
export type VehicleChange = z.infer<typeof beVehicleChangeSchema>;
export type FleetRow = z.infer<typeof beFleetRowSchema>;
export type { VehicleFormInput, VehicleFormValues, VehicleTransferInput } from "./input-schemas";

/** Sửa xe: `version` của lần đọc trước (BE trả 409 OPTIMISTIC_LOCK nếu đã đổi). */
export interface UpdateVehicleInput {
  vehicleId: string;
  version: number;
  body: VehicleFormValues;
}

export interface SetVehicleStatusInput {
  vehicle: Vehicle;
  status: Vehicle["status"];
}

export interface TransferVehicleInput {
  vehicle: Vehicle;
  toWarehouseId: string;
  reason: string;
}
