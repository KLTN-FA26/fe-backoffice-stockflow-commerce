/**
 * Shipping — selector thuần của phân xe & tài xế (docs 09 BR-42, BR-49 — XR-2): ứng viên nào chọn được (bận ở chuyến khác thì
 * hiện mờ kèm "Đang ở chuyến …"), chuyến đã phân xe chưa, đổi xe có thật sự đổi gì, chuyến cũ có thông tin đặt xe cũ không.
 * UI-only — Backend phải re-check (409 LOAD_VEHICLE_BUSY / LOAD_DRIVER_BUSY).
 */

import { UI_LABELS } from "@/constants";
import { formatPhone } from "@/lib/format";

import type { AssignmentValues, DriverCandidate, Load, VehicleCandidate } from "./types";

const D = UI_LABELS.shipping.assignment.dialog;

/** Một dòng của combobox xe / tài xế (cùng hình `ComboOption` của `OptionCombobox`). */
export interface CandidateOption {
  value: string;
  label: string;
  detail?: string;
  tag?: string;
  keywords?: readonly string[];
  disabled?: boolean;
}

type Busy = Pick<VehicleCandidate, "busyLoadId" | "busyLoadCode">;

/**
 * BR-49: ứng viên đang ở một chuyến ASSIGNED / DISPATCHED KHÁC — không chọn được. Bận ở chính chuyến này (xe / tài xế đang phân)
 * thì vẫn chọn được khi đổi một bên.
 */
export function isBusyElsewhere(candidate: Busy, loadId: string): boolean {
  return !!(candidate.busyLoadId || candidate.busyLoadCode) && candidate.busyLoadId !== loadId;
}

const busyTag = (candidate: Busy) =>
  candidate.busyLoadCode ? D.busy(candidate.busyLoadCode) : D.busyNoCode;

/** Xe chọn được trước, xe bận sau (mờ, có lý do); giữ thứ tự BE trong mỗi nhóm. */
export function vehicleOptionsOf(
  vehicles: readonly VehicleCandidate[],
  loadId: string,
): CandidateOption[] {
  return sortFreeFirst(
    vehicles.map((vehicle) => {
      const busy = isBusyElsewhere(vehicle, loadId);
      return {
        value: vehicle.vehicleId,
        label: vehicle.plate,
        ...(busy ? { tag: busyTag(vehicle), disabled: true } : {}),
      };
    }),
  );
}

/** Tài xế: tên / điện thoại · hạng bằng; bận như xe. */
export function driverOptionsOf(
  drivers: readonly DriverCandidate[],
  loadId: string,
): CandidateOption[] {
  return sortFreeFirst(
    drivers.map((driver) => {
      const busy = isBusyElsewhere(driver, loadId);
      const detail = [
        driver.phone && formatPhone(driver.phone),
        driver.licenseClass ? D.licenseClass(driver.licenseClass) : null,
      ]
        .filter(Boolean)
        .join(" · ");
      return {
        value: driver.userId,
        label: driver.name,
        ...(detail ? { detail } : {}),
        ...(driver.phone ? { keywords: [driver.phone] } : {}),
        ...(busy ? { tag: busyTag(driver), disabled: true } : {}),
      };
    }),
  );
}

function sortFreeFirst(options: CandidateOption[]): CandidateOption[] {
  return [...options.filter((o) => !o.disabled), ...options.filter((o) => o.disabled)];
}

/** Ứng viên chọn được theo id (không có / bận ở chuyến khác → undefined). */
export function pickable<T extends Busy>(
  candidates: readonly T[],
  id: string,
  idOf: (candidate: T) => string,
  loadId: string,
): T | undefined {
  const found = candidates.find((candidate) => idOf(candidate) === id);
  return found && !isBusyElsewhere(found, loadId) ? found : undefined;
}

type AssignmentState = Pick<Load, "assignedVehicle" | "assignedDriver">;

/** Chuyến đã có xe + tài xế của kho (hợp đồng P2 `assignedVehicle` / `assignedDriver`). */
export function isAssigned(load: AssignmentState): boolean {
  return !!load.assignedVehicle && !!load.assignedDriver;
}

/** Đổi xe / tài xế mà giữ nguyên cả hai = không đổi gì (khỏi gọi BE, khỏi bắt in lại bộ chứng từ). */
export function isSameAssignment(
  load: AssignmentState,
  values: Pick<AssignmentValues, "vehicleId" | "driverUserId">,
): boolean {
  return (
    load.assignedVehicle?.vehicleId === values.vehicleId &&
    load.assignedDriver?.userId === values.driverUserId
  );
}

type LegacyLoad = Pick<Load, "waybillNo" | "bookedAt" | "bookedPrice" | "bookingNote">;

/** Chuyến trước XR-2 còn thông tin đặt xe thuê ngoài (mã vận đơn, giá, lúc đặt, ghi chú) — chỉ đọc (09 §5.2 ⚠️). */
export function hasLegacyBooking(load: LegacyLoad): boolean {
  return !!load.waybillNo || !!load.bookedAt || load.bookedPrice != null || !!load.bookingNote;
}
