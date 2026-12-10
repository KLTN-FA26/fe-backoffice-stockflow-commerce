/**
 * Xe của công ty theo kho (docs 09 BR-48, XR-1; BE `VehicleController`), base `/api/v1/fulfillment`:
 *
 *   GET  /fulfillment/vehicles?warehouseId&vehicleTypeId&status&search&page&size → PageResponse<Vehicle> (…:READ)
 *   GET  /fulfillment/vehicles/fleet?warehouseId           → số xe theo kho × loại × trạng thái
 *   GET  /fulfillment/vehicles/{id} · /{id}/changes        → xe; nhật ký mới nhất trước
 *   POST /fulfillment/vehicles                             → 201; 409 VEHICLE_PLATE_TAKEN (…:UPDATE)
 *   PUT  /fulfillment/vehicles/{id} {…, version}           → sửa biển số, loại, trạng thái, ghi chú
 *   POST /fulfillment/vehicles/{id}/status {status, version}
 *   POST /fulfillment/vehicles/{id}/transfer {toWarehouseId, reason, version} → chuyển kho một bước
 *
 * Không có DELETE: xe không dùng nữa là INACTIVE. Người gắn kho chỉ thấy xe của kho mình (BE lọc, xe kho khác 404).
 */

import { PAGE_SIZE } from "@/constants";
import { api } from "@/lib/api/client";

import {
  beFleetSchema,
  beVehicleChangeListSchema,
  beVehiclePageSchema,
  beVehicleSchema,
} from "./schemas";

import type { VEHICLE_STATUSES } from "@/constants";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type { VehicleFormValues } from "./input-schemas";
import type {
  FleetRow,
  SetVehicleStatusInput,
  TransferVehicleInput,
  UpdateVehicleInput,
  Vehicle,
  VehicleChange,
} from "./types";

export const VEHICLES_PATH = "/fulfillment/vehicles";
const vehiclePath = (id: string) => `${VEHICLES_PATH}/${encodeURIComponent(id)}`;

export interface ListVehicleParams extends ListQueryParams {
  warehouseId?: string;
  vehicleTypeId?: string;
  /** BE nhận MỘT trạng thái. */
  status?: (typeof VEHICLE_STATUSES)[number];
  /** Tìm trong biển số, gõ có hay không có gạch / chấm đều được. */
  search?: string;
}

export async function listVehicles(
  params: ListVehicleParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Vehicle>> {
  const { data } = await api.get<unknown>(VEHICLES_PATH, {
    params: {
      page: Math.max(0, params.page ?? 0),
      size: params.size ?? PAGE_SIZE.md,
      warehouseId: params.warehouseId || undefined,
      vehicleTypeId: params.vehicleTypeId || undefined,
      status: params.status || undefined,
      search: params.search?.trim() || undefined,
    },
    signal,
  });
  return beVehiclePageSchema.parse(data);
}

export async function getVehicle(id: string, signal?: AbortSignal): Promise<Vehicle> {
  const { data } = await api.get<unknown>(vehiclePath(id), { signal });
  return beVehicleSchema.parse(data);
}

export async function getVehicleChanges(
  id: string,
  signal?: AbortSignal,
): Promise<VehicleChange[]> {
  const { data } = await api.get<unknown>(`${vehiclePath(id)}/changes`, { signal });
  return beVehicleChangeListSchema.parse(data);
}

export async function getFleet(warehouseId?: string, signal?: AbortSignal): Promise<FleetRow[]> {
  const { data } = await api.get<unknown>(`${VEHICLES_PATH}/fleet`, {
    params: { warehouseId: warehouseId || undefined },
    signal,
  });
  return beFleetSchema.parse(data);
}

export async function createVehicle(body: VehicleFormValues): Promise<Vehicle> {
  const { data } = await api.post<unknown>(VEHICLES_PATH, body);
  return beVehicleSchema.parse(data);
}

/** PUT thay thế toàn bộ: ghi chú vắng = xoá; kho gửi kèm phải là kho hiện tại (đổi kho = chuyển kho). */
export async function updateVehicle({
  vehicleId,
  version,
  body,
}: UpdateVehicleInput): Promise<Vehicle> {
  const { data } = await api.put<unknown>(vehiclePath(vehicleId), { ...body, version });
  return beVehicleSchema.parse(data);
}

export async function setVehicleStatus({
  vehicle,
  status,
}: SetVehicleStatusInput): Promise<Vehicle> {
  const { data } = await api.post<unknown>(`${vehiclePath(vehicle.vehicleId)}/status`, {
    status,
    version: vehicle.version,
  });
  return beVehicleSchema.parse(data);
}

export async function transferVehicle({
  vehicle,
  toWarehouseId,
  reason,
}: TransferVehicleInput): Promise<Vehicle> {
  const { data } = await api.post<unknown>(`${vehiclePath(vehicle.vehicleId)}/transfer`, {
    toWarehouseId,
    reason: reason.trim(),
    version: vehicle.version,
  });
  return beVehicleSchema.parse(data);
}
