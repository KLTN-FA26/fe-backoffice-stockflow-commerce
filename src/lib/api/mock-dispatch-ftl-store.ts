/**
 * Seed mock chuyến xe (một xe của kế hoạch xếp xe): hai kế hoạch phủ đủ tình huống của slice "phân xe & tài xế (XR-2) → in bộ
 * chứng từ → xác nhận bàn giao" —
 * - xe 1 (chuyến cũ, LOADING) có kiện của đơn đã huỷ cần dỡ và một đơn còn đợt thanh toán trước khi giao chưa thu (BE từ chối cả xe);
 * - xe 2 đã phân xe & tài xế (ASSIGNED, mã chuyến BR-24), chưa in bộ chứng từ — xe và tài xế của nó hiện "Đang ở chuyến …";
 * - xe 3 chưa phân xe (PLANNED) chở một đơn không bị chặn — luồng "vui" phân xe → in bộ chứng từ → bàn giao;
 * - xe 4 (chuyến cũ) đã huỷ sau khi đặt xe thuê ngoài (nhắc huỷ xe ở ngoài hệ thống);
 * - kế hoạch thứ hai: xe 1 là chuyến cũ đã đặt xe thuê ngoài, migration đưa về PLANNED — còn "Thông tin đặt xe (cũ)" chỉ đọc;
 *   xe 2 (chuyến cũ) đã bàn giao với lô HANDED_OVER và DELIVERY_FAILED.
 * Đơn lấy từ mock-data; xe / tài xế lấy từ mock P1 (`mock-dispatch-fleet`). Chỉ type được import từ store (store gọi seed).
 */

import {
  DISPATCHER,
  PLAN,
  TRUCK,
  parcel,
  scan,
  shipmentOf,
  vehicle,
  withWaybill,
  type FtlSeedOrder,
} from "./mock-dispatch-ftl-factory";
import { eligibleDrivers, eligibleVehicles } from "./mock-dispatch-fleet";
import { makeTripCode, warehousePrefix } from "./mock-dispatch-trip-code";
import { freightMock } from "./mock-freight-store";

import type {
  DispatchState,
  MockHandoverBlock,
  MockLoad,
  MockShipment,
} from "./mock-dispatch-store";

export type { FtlSeedOrder };

/** Ngày seed của các chuyến (21/10/2026), dạng `YYMMDD` trong mã chuyến (BR-24). */
const SEED_DAY = "261021";

const OTHER_PLAN = { id: "LP-2026-0002", code: "LP-2026-0002" } as const;

const UNPAID: MockHandoverBlock = {
  reasonCode: "ORDER_BALANCE_NOT_PAID",
  amountDue: 15_000_000,
  deliveryBatchSeq: 1,
};

/** Thêm các kế hoạch + xe mẫu vào store; bỏ qua khi mock-data không đủ đơn. */
export function seedFtlScenario(
  state: DispatchState,
  orders: readonly FtlSeedOrder[],
  existing: readonly MockShipment[],
): void {
  const warehouseId = existing[0]?.warehouseId ?? "";
  const used = new Set([...state.shipments.values()].map((s) => s.orderId));
  const [a, b, c, d, e] = orders.filter((o) => !used.has(o.orderId));
  if (!a || !b || !c || !d || !warehouseId) return;

  const a1 = parcel(a.orderNumber, 1);
  const a2 = parcel(a.orderNumber, 2);
  const a3 = parcel(a.orderNumber, 3);
  const b1 = parcel(b.orderNumber, 1);
  const b2 = parcel(b.orderNumber, 2);
  const c1 = parcel(c.orderNumber, 1);
  const d1 = parcel(d.orderNumber, 1);
  const shipA = shipmentOf(a, warehouseId, [a1, a2, a3]);
  const shipB = shipmentOf(b, warehouseId, [b1, b2]);
  // Đơn đã huỷ khi xe 1 đang xếp: lô rời biên bản, kiện đã quét lên xe thành "cần dỡ"
  const shipC = shipmentOf(c, warehouseId, [c1], "CANCELLED");
  const shipD = shipmentOf(d, warehouseId, [d1]);
  // Đơn B còn đợt thanh toán trước khi giao chưa thu: BE từ chối ký cả xe chở nó (09 BR-18)
  shipB.block = UNPAID;
  for (const s of [shipA, shipB, shipC, shipD]) state.shipments.set(s.shipmentId, s);

  // Mã chuyến hệ thống đã cấp ở ngày seed (BR-24); bộ đếm đi tiếp từ đó
  const prefix = warehousePrefix(state, warehouseId);
  state.waybillCounters.set(`${warehouseId}|${SEED_DAY}`, 3);
  const booked = (plate: string, driver: string, phone: string) => ({
    vehiclePlate: plate,
    driverName: driver,
    driverPhone: phone,
  });
  const v1 = vehicle(state, 1, warehouseId, "LOADING", {
    ...booked("29C-123.45", "Lê Văn Tải", "0903 111 222"),
    loadingStartedAt: "2026-10-21T03:00:00Z",
    placed: [a1, a2, b1],
    members: [shipA, shipB],
  });
  Object.assign(v1.ftl, { bookedAt: "2026-10-21T01:00:00Z", bookedBy: DISPATCHER });
  // Chuyến cũ (trước XR-2): đặt xe thuê ngoài, giữ mã vận đơn
  withWaybill(v1, makeTripCode(prefix, SEED_DAY, 1));
  scan(v1, a1);
  scan(v1, c1);
  v1.ftl.pendingUnloads.push({
    packageId: c1.packageId,
    labelCode: c1.labelCode,
    shipmentId: shipC.shipmentId,
    shipmentCode: shipC.code,
    reason: `Đơn ${c.orderNumber} đã huỷ khi xe đang xếp hàng`,
    requestedAt: "2026-10-21T03:25:00Z",
  });

  // Xe 2 đã phân xe & tài xế của kho (XR-2), chưa in bộ chứng từ
  const v2 = vehicle(state, 2, warehouseId, "PLANNED", {
    code: makeTripCode(prefix, SEED_DAY, 2),
    placed: [a3, b2],
    members: [shipA, shipB],
  });
  seedAssignment(v2, "2026-10-21T01:30:00Z");

  // Xe 3 chưa phân xe, chở một đơn không bị chặn: phân xe & tài xế → in bộ chứng từ → xác nhận bàn giao
  vehicle(state, 3, warehouseId, "PLANNED", {
    code: makeTripCode(prefix, SEED_DAY, 3),
    placed: [d1],
    members: [shipD],
  });

  vehicle(state, 4, warehouseId, "CANCELLED", {
    ...booked("29H-555.66", "Phạm Văn Lái", "0988 777 666"),
    placed: [],
    members: [],
    cancelledAt: "2026-10-21T04:00:00Z",
    cancelReason: `auto-cancelled: nothing to carry - order ${c.orderNumber} cancelled`,
    ftl: {
      loadPlanId: PLAN.id,
      loadPlanCode: PLAN.code,
      vehicleSeq: 4,
      vehicleTypeCode: TRUCK,
      placed: new Set(),
      bookedAt: "2026-10-21T01:45:00Z",
      bookedBy: DISPATCHER,
      bookingCancelledAt: null,
      bookingCancelReason: null,
      pendingUnloads: [],
      carrierBookingToCancel: true,
    },
  });

  // Lô của kế hoạch giữ trên xe đầu tiên của nó (một lô nằm trên một chuyến còn sống)
  shipA.loadId = v1.loadId;
  shipB.loadId = v1.loadId;
  shipD.loadId = "LD-2026-F003";

  seedSecondPlan(state, warehouseId, [e, existing]);
}

/**
 * Phân xe & tài xế seed (hợp đồng P2): xe AVAILABLE đầu tiên đúng loại và tài xế đang làm đầu tiên của mock P1; biển số / tài
 * xế chụp lên chuyến (q2). Mock P1 không có ứng viên thì chuyến giữ PLANNED.
 */
function seedAssignment(load: MockLoad, at: string): void {
  const [vehicleOf] = eligibleVehicles(load);
  const [driver] = eligibleDrivers();
  if (!vehicleOf || !driver) return;
  load.assignment = {
    vehicleId: vehicleOf.vehicleId,
    plate: vehicleOf.plate,
    driverUserId: driver.userId,
    driverName: driver.name,
    driverPhone: driver.phone,
    assignedAt: at,
    assignedBy: "mock-dispatcher",
    assignedByName: DISPATCHER,
    note: null,
  };
  Object.assign(load, {
    status: "ASSIGNED",
    vehiclePlate: vehicleOf.plate,
    driverName: driver.name,
    driverPhone: driver.phone,
  });
  load.assignmentLog = [
    {
      id: `${load.loadId}-assignment-1`,
      action: "ASSIGN",
      vehicleId: vehicleOf.vehicleId,
      vehiclePlate: vehicleOf.plate,
      driverUserId: driver.userId,
      driverName: driver.name,
      driverPhone: driver.phone,
      note: null,
      reason: null,
      actedBy: "mock-dispatcher",
      actedByName: DISPATCHER,
      actedAt: at,
    },
  ];
}

/**
 * Kế hoạch thứ hai: một chuyến cũ đã đặt xe thuê ngoài mà migration P2 đưa về PLANNED (thông tin đặt xe cũ chỉ đọc, 09 §5.2 ⚠️)
 * và một xe đã bàn giao có lô để ghi kết quả giao.
 */
function seedSecondPlan(
  state: DispatchState,
  warehouseId: string,
  [e, existing]: [FtlSeedOrder | undefined, readonly MockShipment[]],
): void {
  if (e) {
    const e1 = parcel(e.orderNumber, 1);
    const shipE = shipmentOf(e, warehouseId, [e1]);
    state.shipments.set(shipE.shipmentId, shipE);
    const v5 = vehicle(state, 5, warehouseId, "PLANNED", {
      placed: [e1],
      members: [shipE],
      waybillNo: "SFC-HCM-261020-004-1",
      bookingNote: "Đặt xe thuê ngoài trước khi chuyển sang phân xe của công ty",
    });
    Object.assign(v5.ftl, {
      loadPlanId: OTHER_PLAN.id,
      loadPlanCode: OTHER_PLAN.code,
      vehicleSeq: 1,
      bookedAt: "2026-10-20T09:00:00Z",
      bookedBy: DISPATCHER,
    });
    freightMock.booked.set(v5.loadId, {
      bookedPrice: 2_300_000,
      bookedPriceAt: "2026-10-20T09:00:00Z",
    });
    shipE.loadId = v5.loadId;
  }
  const [handed, failed] = [existing[5], existing[6]];
  if (!handed) return;
  const members = [handed, failed].filter((s): s is MockShipment => !!s);
  const placed = members.flatMap((s) => s.parcels);
  const v6 = vehicle(state, 6, warehouseId, "DISPATCHED", {
    vehiclePlate: "51D-904.33",
    driverName: "Trần Văn Tài",
    driverPhone: "0903 111 222",
    loadingStartedAt: "2026-10-20T01:00:00Z",
    dispatchedAt: "2026-10-20T03:00:00Z",
    carrierRepresentative: "Trần Văn Tài",
    signatureRef: "BB-2026-0001",
    placed,
    members,
  });
  Object.assign(v6.ftl, {
    loadPlanId: OTHER_PLAN.id,
    loadPlanCode: OTHER_PLAN.code,
    vehicleSeq: 2,
    bookedAt: "2026-10-20T00:30:00Z",
    bookedBy: DISPATCHER,
  });
  // Chuyến cũ (trước 04/12/2026) giữ mã vận đơn do bên vận chuyển cấp, dạng cũ
  withWaybill(v6, "GHN-250000");
  // Mốc cũ (BE #569) Quản lý kho ghi theo giờ bên vận chuyển báo — chỉ đọc (hợp đồng P4); chưa có mốc rời kho mới (q3 P4)
  v6.trackingMilestones.push({
    milestone: "PICKED_UP",
    carrierReportedAt: "2026-10-20T03:30:00Z",
    recordedAt: "2026-10-20T03:40:00Z",
    recordedBy: DISPATCHER,
    recordedByName: DISPATCHER,
    enteredOnBehalf: false,
  });
  for (const parcelOf of placed) scan(v6, parcelOf, "2026-10-20T02:30:00Z");
  for (const shipment of members) {
    shipment.status = shipment === failed ? "DELIVERY_FAILED" : "HANDED_OVER";
    shipment.handedOverAt = v6.dispatchedAt;
    shipment.loadId = v6.loadId;
    shipment.timeline.push({
      status: "HANDED_OVER",
      occurredAt: v6.dispatchedAt ?? "2026-10-20T03:00:00Z",
      recordedByName: DISPATCHER,
      note: null,
    });
  }
  if (failed) {
    failed.failureReason = "CUSTOMER_ABSENT";
    failed.outcomeAt = "2026-10-20T08:00:00Z";
    failed.timeline.push({
      status: "DELIVERY_FAILED",
      occurredAt: failed.outcomeAt,
      recordedByName: "Điều phối đơn hàng (mock)",
      note: null,
    });
  }
}
