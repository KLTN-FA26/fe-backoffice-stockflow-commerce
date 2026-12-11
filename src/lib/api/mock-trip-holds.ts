/**
 * Mock — xe / tài xế đang bị giữ bởi chuyến ASSIGNED / DISPATCHED (docs 09 BR-49, hợp đồng P2): màn Xe và màn Tài xế từ chối
 * Ngưng / Bảo dưỡng / chuyển kho bằng 409 `VEHICLE_ON_TRIP` / `DRIVER_ON_TRIP` kèm mã chuyến (`details.loadCode`). Nguồn giữ chỗ
 * do mock chuyến xe đăng ký (`setTripHoldSource`) — module này không import mock chuyến để tránh phụ thuộc vòng.
 */

import { fail } from "./mock-route-utils";

import type { MockResponseShape } from "./mock-route-utils";

export interface TripHold {
  loadId: string;
  code: string;
  vehicleId: string | null;
  driverUserId: string | null;
}

let source: (() => Promise<readonly TripHold[]>) | null = null;

export function setTripHoldSource(next: () => Promise<readonly TripHold[]>): void {
  source = next;
}

const holds = async (): Promise<readonly TripHold[]> => (source ? source() : []);

export async function vehicleTrip(vehicleId: string): Promise<TripHold | undefined> {
  return (await holds()).find((hold) => hold.vehicleId === vehicleId);
}

export async function driverTrip(userId: string): Promise<TripHold | undefined> {
  return (await holds()).find((hold) => hold.driverUserId === userId);
}

/** 409 `VEHICLE_ON_TRIP` / `DRIVER_ON_TRIP` kèm mã chuyến đang giữ. */
export const onTrip = (
  code: "VEHICLE_ON_TRIP" | "DRIVER_ON_TRIP",
  hold: TripHold,
): MockResponseShape =>
  fail(409, code, `Held by trip ${hold.code} until it is completed`, [], {
    loadId: hold.loadId,
    loadCode: hold.code,
  });
