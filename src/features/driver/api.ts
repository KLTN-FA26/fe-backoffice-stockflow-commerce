/**
 * Hồ sơ tài xế theo kho (docs 09 §2–§3, BR-48; BE `DriverController`), base `/api/v1/fulfillment`:
 *
 *   GET  /fulfillment/drivers?warehouseId&status&licenseClass&search&page&size → PageResponse<Driver> (…:READ)
 *   GET  /fulfillment/drivers/{id} · /{id}/changes          → hồ sơ; nhật ký mới nhất trước
 *   GET  /fulfillment/drivers/candidates?warehouseId        → tài khoản Tài xế của kho chưa có hồ sơ (…:UPDATE)
 *   POST /fulfillment/drivers {userId, warehouseId, licenseClass, phone, note} → 201
 *   PUT  /fulfillment/drivers/{id} {licenseClass, phone, note, version}       → không đổi tài khoản / kho
 *   POST /fulfillment/drivers/{id}/status {status, reason?, version}         → lý do bắt buộc khi INACTIVE
 *   POST /fulfillment/drivers/{id}/transfer {toWarehouseId, reason, version} → chuyển kho (q5)
 *
 * Không có DELETE. Người gắn kho chỉ thấy hồ sơ kho mình (BE lọc; kho khác → DRIVER_NOT_FOUND).
 */

import { PAGE_SIZE } from "@/constants";
import { api } from "@/lib/api/client";

import {
  beDriverCandidateListSchema,
  beDriverChangeListSchema,
  beDriverPageSchema,
  beDriverSchema,
} from "./schemas";

import type { DRIVER_LICENSE_CLASSES, DRIVER_STATUSES } from "@/constants";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type { DriverCreateValues } from "./input-schemas";
import type {
  Driver,
  DriverCandidate,
  DriverChange,
  SetDriverStatusInput,
  TransferDriverInput,
  UpdateDriverInput,
} from "./types";

export const DRIVERS_PATH = "/fulfillment/drivers";
const driverPath = (id: string) => `${DRIVERS_PATH}/${encodeURIComponent(id)}`;

export interface ListDriverParams extends ListQueryParams {
  warehouseId?: string;
  /** BE nhận MỘT trạng thái. */
  status?: (typeof DRIVER_STATUSES)[number];
  licenseClass?: (typeof DRIVER_LICENSE_CLASSES)[number];
  /** Tìm trong tên, tài khoản, điện thoại. */
  search?: string;
}

export async function listDrivers(
  params: ListDriverParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Driver>> {
  const { data } = await api.get<unknown>(DRIVERS_PATH, {
    params: {
      page: Math.max(0, params.page ?? 0),
      size: params.size ?? PAGE_SIZE.md,
      warehouseId: params.warehouseId || undefined,
      status: params.status || undefined,
      licenseClass: params.licenseClass || undefined,
      search: params.search?.trim() || undefined,
    },
    signal,
  });
  return beDriverPageSchema.parse(data);
}

export async function getDriver(id: string, signal?: AbortSignal): Promise<Driver> {
  const { data } = await api.get<unknown>(driverPath(id), { signal });
  return beDriverSchema.parse(data);
}

export async function getDriverChanges(id: string, signal?: AbortSignal): Promise<DriverChange[]> {
  const { data } = await api.get<unknown>(`${driverPath(id)}/changes`, { signal });
  return beDriverChangeListSchema.parse(data);
}

export async function listDriverCandidates(
  warehouseId: string,
  signal?: AbortSignal,
): Promise<DriverCandidate[]> {
  const { data } = await api.get<unknown>(`${DRIVERS_PATH}/candidates`, {
    params: { warehouseId },
    signal,
  });
  return beDriverCandidateListSchema.parse(data);
}

export async function createDriver(body: DriverCreateValues): Promise<Driver> {
  const { data } = await api.post<unknown>(DRIVERS_PATH, body);
  return beDriverSchema.parse(data);
}

/** PUT thay thế toàn bộ: ghi chú vắng = xoá. */
export async function updateDriver({
  driverId,
  version,
  body,
}: UpdateDriverInput): Promise<Driver> {
  const { data } = await api.put<unknown>(driverPath(driverId), { ...body, version });
  return beDriverSchema.parse(data);
}

export async function setDriverStatus({
  driver,
  status,
  reason,
}: SetDriverStatusInput): Promise<Driver> {
  const { data } = await api.post<unknown>(`${driverPath(driver.driverId)}/status`, {
    status,
    reason: reason?.trim() || undefined,
    version: driver.version,
  });
  return beDriverSchema.parse(data);
}

export async function transferDriver({
  driver,
  toWarehouseId,
  reason,
}: TransferDriverInput): Promise<Driver> {
  const { data } = await api.post<unknown>(`${driverPath(driver.driverId)}/transfer`, {
    toWarehouseId,
    reason: reason.trim(),
    version: driver.version,
  });
  return beDriverSchema.parse(data);
}
