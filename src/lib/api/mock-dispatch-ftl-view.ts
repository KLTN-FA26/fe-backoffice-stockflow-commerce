/**
 * Mock giao hàng cho bên vận chuyển — phần response của chuyến xe (một xe của kế hoạch xếp xe): trường kế hoạch, đặt xe, mã vận đơn,
 * mốc hành trình, và các kiện thuộc xe (chuyến chỉ hiện kiện kế hoạch xếp lên xe đó).
 */

import { getVehicleTypeStore } from "./mock-vehicle-type-store";

import type { MockLoad, MockParcel, MockShipment } from "./mock-dispatch-store";

/** Kiện của lô nằm trên chuyến này: chỉ kiện kế hoạch xếp lên xe. */
export const parcelsOn = (load: MockLoad, shipment: MockShipment): MockParcel[] =>
  shipment.parcels.filter((parcel) => load.ftl.placed.has(parcel.packageId));

export const ftlRowFields = (load: MockLoad) => ({
  loadPlanId: load.ftl.loadPlanId,
  loadPlanCode: load.ftl.loadPlanCode,
  vehicleSeq: load.ftl.vehicleSeq,
  waybillNo: load.waybillNo,
});

/** BE `LoadResponse.Vehicle` (NC-1b): loại xe của kế hoạch + thùng xe + tải trọng, đọc từ danh mục loại xe của mock. */
function vehicleView(load: MockLoad) {
  const type = [...getVehicleTypeStore().values()].find((t) => t.code === load.ftl.vehicleTypeCode);
  if (!type) return undefined;
  return {
    typeId: type.vehicleTypeId,
    typeCode: type.code,
    typeName: type.name,
    kind: type.kind,
    boxLengthMm: type.innerLengthMm,
    boxWidthMm: type.innerWidthMm,
    boxHeightMm: type.innerHeightMm,
    maxPayloadKg: type.maxPayloadKg,
  };
}

export function ftlDetailFields(load: MockLoad) {
  const ftl = load.ftl;
  return {
    ...ftlRowFields(load),
    vehicleTypeCode: ftl.vehicleTypeCode,
    vehicle: vehicleView(load),
    bookingNote: load.bookingNote ?? undefined,
    bookedAt: ftl.bookedAt,
    bookedBy: ftl.bookedBy,
    // Mock lưu sẵn tên người đặt xe ở `bookedBy`
    bookedByName: ftl.bookedBy,
    bookingCancelledAt: ftl.bookingCancelledAt,
    bookingCancelReason: ftl.bookingCancelReason,
    pendingUnloads: ftl.pendingUnloads,
    carrierBookingToCancel: ftl.carrierBookingToCancel,
    cancelReasonCode: ftl.cancelReasonCode ?? undefined,
    replacementLoadId: ftl.replacementLoadId ?? undefined,
    replacementLoadCode: ftl.replacementLoadId ? `${load.code}-R` : undefined,
    trackingMilestones: load.trackingMilestones,
  };
}

export const ftlManifestFields = (load: MockLoad) => ({
  loadPlanCode: load.ftl.loadPlanCode,
  vehicleSeq: load.ftl.vehicleSeq,
  vehicleTypeCode: load.ftl.vehicleTypeCode,
  waybillNo: load.waybillNo,
});
