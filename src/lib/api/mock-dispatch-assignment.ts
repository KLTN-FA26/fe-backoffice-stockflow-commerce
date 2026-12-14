/**
 * Mock phân xe & tài xế cho chuyến (hợp đồng P2 `P2-api-contract.md`; docs 09 §4.2 bước 6, BR-42, BR-49 — XR-2): ứng viên, phân
 * (lại), bỏ phân, lịch sử. Mã lỗi đúng hợp đồng: 409 INVALID_LOAD_TRANSITION, OPTIMISTIC_LOCK, LOAD_VEHICLE_NOT_ELIGIBLE,
 * LOAD_DRIVER_NOT_ELIGIBLE, LOAD_VEHICLE_BUSY / LOAD_DRIVER_BUSY (kèm `details.loadCode`); 400 VALIDATION_FAILED. Biển số, tên,
 * điện thoại tài xế chụp lại lên chuyến lúc phân (q2) — đổi xe / tài xế làm bộ chứng từ đã in thành "đã đổi" (BR-37).
 */

import { eligibleDrivers, eligibleVehicles, heldElsewhere, holdsOf } from "./mock-dispatch-fleet";
import { vehicleView } from "./mock-dispatch-ftl-view";
import { MOCK_DISPATCHER } from "./mock-dispatch-store";
import { loadDetailView } from "./mock-dispatch-view";
import { fail, ok, validationFailed } from "./mock-route-utils";

import type { DispatchState, MockAssignmentEntry, MockLoad } from "./mock-dispatch-store";
import type { MockResponseShape } from "./mock-route-utils";

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const MOCK_DISPATCHER_ID = "mock-dispatcher";
const statusInvalid = (load: MockLoad, action: string) =>
  fail(409, "INVALID_LOAD_TRANSITION", `Load ${load.code} is ${load.status}; it cannot ${action}`);
const stale = (load: MockLoad, version: unknown) =>
  fail(409, "OPTIMISTIC_LOCK", `Load ${load.code} changed since version ${String(version)}`);
const busy = (
  code: "LOAD_VEHICLE_BUSY" | "LOAD_DRIVER_BUSY",
  hold: { loadId: string; code: string },
) =>
  fail(409, code, `Already on trip ${hold.code}`, [], { loadId: hold.loadId, loadCode: hold.code });

/** `GET loads/{id}/assignment-options`: xe + tài xế chọn được, kèm thông tin bận (BR-49); loại xe chỉ đọc (BR-42). */
export function assignmentOptions(state: DispatchState, load: MockLoad): MockResponseShape {
  const holds = holdsOf(state).filter((hold) => hold.loadId !== load.loadId);
  const busyOf = (match: (hold: (typeof holds)[number]) => boolean) => {
    const hold = holds.find(match);
    return hold ? { busyLoadId: hold.loadId, busyLoadCode: hold.code } : {};
  };
  return ok({
    vehicleType: vehicleView(load),
    vehicles: eligibleVehicles(load).map((v) => ({
      vehicleId: v.vehicleId,
      plate: v.plate,
      status: v.status,
      ...busyOf((hold) => hold.vehicleId === v.vehicleId),
    })),
    drivers: eligibleDrivers().map((d) => ({
      userId: d.userId,
      name: d.name,
      phone: d.phone,
      licenseClass: d.licenseClass,
      ...busyOf((hold) => hold.driverUserId === d.userId),
    })),
  });
}

function log(
  load: MockLoad,
  entry: Omit<MockAssignmentEntry, "id" | "actedBy" | "actedByName" | "actedAt">,
) {
  const at = new Date().toISOString();
  load.assignmentLog = [
    {
      ...entry,
      id: `${load.loadId}-assignment-${(load.assignmentLog?.length ?? 0) + 1}`,
      actedBy: MOCK_DISPATCHER_ID,
      actedByName: MOCK_DISPATCHER,
      actedAt: at,
    },
    ...(load.assignmentLog ?? []),
  ];
}

/** `POST loads/{id}/assignment`: PLANNED → ASSIGNED; chuyến ASSIGNED gọi lại = phân lại (đổi xe / tài xế). */
export function assign(
  state: DispatchState,
  load: MockLoad,
  body: Record<string, unknown>,
): MockResponseShape {
  if (load.status !== "PLANNED" && load.status !== "ASSIGNED")
    return statusInvalid(load, "be assigned");
  if (body.version !== load.version) return stale(load, body.version);
  const [vehicleId, driverUserId, note] = [
    text(body.vehicleId),
    text(body.driverUserId),
    text(body.note),
  ];
  if (!vehicleId) return validationFailed("vehicleId", "must not be null");
  if (!driverUserId) return validationFailed("driverUserId", "must not be null");
  if (note.length > 500) return validationFailed("note", "size must be at most 500");
  const vehicle = eligibleVehicles(load).find((v) => v.vehicleId === vehicleId);
  if (!vehicle) return fail(409, "LOAD_VEHICLE_NOT_ELIGIBLE", "Vehicle not eligible for this trip");
  const driver = eligibleDrivers().find((d) => d.userId === driverUserId);
  if (!driver) return fail(409, "LOAD_DRIVER_NOT_ELIGIBLE", "Driver not eligible for this trip");
  const vehicleHold = heldElsewhere(state, load, (hold) => hold.vehicleId === vehicleId);
  if (vehicleHold) return busy("LOAD_VEHICLE_BUSY", vehicleHold);
  const driverHold = heldElsewhere(state, load, (hold) => hold.driverUserId === driverUserId);
  if (driverHold) return busy("LOAD_DRIVER_BUSY", driverHold);
  const at = new Date().toISOString();
  load.assignment = {
    vehicleId,
    plate: vehicle.plate,
    driverUserId,
    driverName: driver.name,
    driverPhone: driver.phone,
    assignedAt: at,
    assignedBy: MOCK_DISPATCHER_ID,
    assignedByName: MOCK_DISPATCHER,
    note: note || null,
  };
  // q2: chụp lại biển số / tài xế / điện thoại lên chuyến — chứng từ, thông báo, cổng khách đọc từ đây
  Object.assign(load, {
    vehiclePlate: vehicle.plate,
    driverName: driver.name,
    driverPhone: driver.phone,
    status: "ASSIGNED",
    version: load.version + 1,
  });
  log(load, {
    action: "ASSIGN",
    vehicleId,
    vehiclePlate: vehicle.plate,
    driverUserId,
    driverName: driver.name,
    driverPhone: driver.phone,
    note: note || null,
    reason: null,
  });
  return ok(loadDetailView(state, load));
}

/** `POST loads/{id}/unassignment`: ASSIGNED → PLANNED, bắt buộc lý do (BR-49); xe và tài xế rảnh lại. */
export function unassign(
  state: DispatchState,
  load: MockLoad,
  body: Record<string, unknown>,
): MockResponseShape {
  if (load.status !== "ASSIGNED") return statusInvalid(load, "be unassigned");
  if (body.version !== load.version) return stale(load, body.version);
  const reason = text(body.reason);
  if (!reason) return validationFailed("reason", "must not be blank");
  if (reason.length > 500) return validationFailed("reason", "size must be at most 500");
  const previous = load.assignment;
  load.assignment = null;
  Object.assign(load, {
    vehiclePlate: null,
    driverName: null,
    driverPhone: null,
    status: "PLANNED",
    version: load.version + 1,
  });
  log(load, {
    action: "UNASSIGN",
    vehicleId: previous?.vehicleId ?? null,
    vehiclePlate: previous?.plate ?? null,
    driverUserId: previous?.driverUserId ?? null,
    driverName: previous?.driverName ?? null,
    driverPhone: previous?.driverPhone ?? null,
    note: null,
    reason,
  });
  return ok(loadDetailView(state, load));
}

/** `GET loads/{id}/assignments`: lịch sử, mới nhất trước. */
export const assignmentHistory = (load: MockLoad): MockResponseShape =>
  ok(load.assignmentLog ?? []);
