/**
 * Mock chuyến xe — ghi nhận đặt xe, huỷ đặt xe, bắt đầu xếp, ghi mốc hành trình (BE `DispatchService` / `DispatchLoad`, BE
 * #569): đặt xe là khai báo tay — giá đã thoả thuận bắt buộc, biển số / tài xế / mã vận đơn nếu đã có. Bắt đầu xếp trả cảnh
 * báo đơn chưa được phép đi. Dỡ kiện / huỷ có kiểm soát: `mock-dispatch-ftl-rules.ts`.
 */

import { MOCK_DISPATCHER, type DispatchState, type MockLoad } from "./mock-dispatch-store";
import { loadDetailView } from "./mock-dispatch-view";
import { freightMock, recordAgreedPrice } from "./mock-freight-store";
import { fail, ok, validationFailed } from "./mock-route-utils";

import type { MockResponseShape } from "./mock-route-utils";

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const stamp = () => new Date().toISOString();
const detail = (state: DispatchState, load: MockLoad) => ok(loadDetailView(state, load));
const invalid = (load: MockLoad, action: string) =>
  fail(409, "INVALID_LOAD_TRANSITION", `Load ${load.code} is ${load.status}; it cannot ${action}`);

const WAYBILL = /^[!-~]{1,64}$/;

/** Mã vận đơn trùng trong cùng hãng, bỏ qua chuyến đã huỷ (BR-23, BE `uk_dispatch_load_waybill`). */
export function waybillHeldBy(
  state: DispatchState,
  load: MockLoad,
  carrierId: string,
  waybillNo: string,
): MockLoad | undefined {
  return [...state.loads.values()].find(
    (other) =>
      other.loadId !== load.loadId &&
      other.status !== "CANCELLED" &&
      other.carrierId === carrierId &&
      other.waybillNo === waybillNo,
  );
}

export function book(
  state: DispatchState,
  load: MockLoad,
  body: Record<string, unknown>,
): MockResponseShape {
  const carrierId = text(body.carrierId);
  if (!carrierId) return validationFailed("carrierId", "must not be null");
  if (load.status !== "PLANNED" && load.status !== "VEHICLE_BOOKED")
    return invalid(load, "be booked");
  const carrier = state.carriers.find((c) => c.carrierId === carrierId);
  if (!carrier) return fail(404, "CARRIER_NOT_FOUND", "Carrier not found");
  if (carrier.status !== "ACTIVE")
    return fail(409, "CARRIER_INACTIVE", `Carrier ${carrier.code} is not in use`);
  const given = text(body.waybillNo);
  if (given && !WAYBILL.test(given))
    return validationFailed("waybillNo", "1-64 printable characters, no spaces");
  // VC-11 / Q8: giá đã thoả thuận bắt buộc cho mọi hãng (400 VALIDATION_FAILED `agreedPrice`)
  const price = recordAgreedPrice(load, body.agreedPrice);
  if ("refusal" in price) return validationFailed("agreedPrice", "must not be null");
  // Bỏ trống: giữ mã đang có khi vẫn cùng hãng, bỏ khi đổi hãng (mã là của một hãng — DispatchLoad.book)
  const waybillNo = given || (carrierId === load.carrierId ? load.waybillNo : null);
  if (waybillNo && waybillHeldBy(state, load, carrierId, waybillNo)) {
    return fail(
      409,
      "WAYBILL_DUPLICATE",
      `Another load of ${carrier.code} has waybill ${waybillNo}`,
    );
  }
  if (waybillNo !== load.waybillNo) {
    load.waybillHistory.push({
      oldWaybillNo: load.waybillNo,
      newWaybillNo: waybillNo,
      source: "MANUAL",
      changedByName: MOCK_DISPATCHER,
      changedAt: stamp(),
      reason: waybillNo ? null : `Booked with carrier ${carrier.code}`,
    });
  }
  load.carrierId = carrierId;
  load.vehiclePlate = text(body.vehiclePlate) || null;
  load.driverName = text(body.driverName) || null;
  load.driverPhone = text(body.driverPhone) || null;
  load.waybillNo = waybillNo;
  load.status = "VEHICLE_BOOKED";
  load.ftl.bookedAt = stamp();
  load.ftl.bookedBy = MOCK_DISPATCHER;
  load.version += 1;
  return detail(state, load);
}

export function cancelBooking(
  state: DispatchState,
  load: MockLoad,
  reason: string,
): MockResponseShape {
  if (load.status === "PLANNED") return detail(state, load);
  if (load.status !== "VEHICLE_BOOKED") return invalid(load, "cancel its booking");
  if (!reason) return validationFailed("reason", "must not be blank");
  // Thông tin đặt xe (hãng, mã vận đơn, biển số, tài xế) bị xoá khỏi chuyến, vẫn lưu trong lịch sử (09 §4.2 bước 6)
  if (load.waybillNo) {
    load.waybillHistory.push({
      oldWaybillNo: load.waybillNo,
      newWaybillNo: null,
      source: "MANUAL",
      changedByName: MOCK_DISPATCHER,
      changedAt: stamp(),
      reason,
    });
  }
  load.carrierId = null;
  load.vehiclePlate = null;
  load.driverName = null;
  load.driverPhone = null;
  load.waybillNo = null;
  // ck_dispatch_load_price_planned: về PLANNED thì xoá giá đặt (VC-11)
  freightMock.booked.delete(load.loadId);
  load.status = "PLANNED";
  load.ftl.bookedAt = null;
  load.ftl.bookedBy = null;
  load.ftl.bookingCancelledAt = stamp();
  load.ftl.bookingCancelReason = reason;
  load.version += 1;
  return detail(state, load);
}

/**
 * Nhập tài xế (BE `DispatchLoad.recordDriver`, WF4-DRIVER): xe đã đặt hoặc đang xếp; chỉ tên + SĐT (vắng thì giữ SĐT
 * cũ), không đụng mã vận đơn. 400 VALIDATION_FAILED tên trống; 409 INVALID_LOAD_TRANSITION chưa đặt xe / đã huỷ / đã rời kho.
 */
export function recordDriver(
  state: DispatchState,
  load: MockLoad,
  body: Record<string, unknown>,
): MockResponseShape {
  const name = text(body.driverName);
  if (!name) return validationFailed("driverName", "must not be blank");
  if (text(body.driverName).length > 120)
    return validationFailed("driverName", "size must be at most 120");
  if (text(body.driverPhone).length > 32)
    return validationFailed("driverPhone", "size must be at most 32");
  if (load.status !== "VEHICLE_BOOKED" && load.status !== "LOADING") {
    return invalid(load, "have a driver recorded");
  }
  const phone = text(body.driverPhone) || load.driverPhone;
  if (name === load.driverName && phone === load.driverPhone) return detail(state, load);
  load.driverName = name;
  load.driverPhone = phone;
  load.version += 1;
  return detail(state, load);
}

/** Bắt đầu xếp: câu trả lời mang cảnh báo đơn chưa được phép đi (`handoverWarnings`); GET khi đang xếp tính lại cùng danh sách. */
export function startLoading(state: DispatchState, load: MockLoad): MockResponseShape {
  if (load.status !== "VEHICLE_BOOKED") {
    return fail(
      409,
      "INVALID_LOAD_TRANSITION",
      `Load ${load.code} has no vehicle booked yet: book it first`,
    );
  }
  load.status = "LOADING";
  load.loadingStartedAt = stamp();
  load.version += 1;
  return ok(loadDetailView(state, load));
}

/** Số phút của `Date` (cắt giây) — BE so thời điểm hãng báo với phút xe rời kho. */
const toMinute = (iso: string) => Math.floor(new Date(iso).getTime() / 60_000);

/**
 * Ghi mốc hành trình (BE `Dispatching.recordTrackingMilestone`, docs 09 §4.5, BR-36): chuyến phải đã rời kho (409
 * TRACKING_MILESTONE_LOAD_NOT_DISPATCHED), mốc PICKED_UP / IN_TRANSIT (400), `reportedAt` không trước phút xe rời kho và không
 * ở tương lai quá 5 phút (400 `reportedAt`), mỗi mốc một lần (409 TRACKING_MILESTONE_ALREADY_RECORDED). Chỉ ghi thêm.
 */
export function recordMilestone(
  state: DispatchState,
  load: MockLoad,
  body: Record<string, unknown>,
): MockResponseShape {
  const milestone = text(body.milestone).toUpperCase();
  if (milestone !== "PICKED_UP" && milestone !== "IN_TRANSIT")
    return validationFailed("milestone", "must be PICKED_UP or IN_TRANSIT");
  if (load.status !== "DISPATCHED" || !load.dispatchedAt) {
    return fail(
      409,
      "TRACKING_MILESTONE_LOAD_NOT_DISPATCHED",
      `Load ${load.code} is ${load.status}: a milestone of its journey is recorded once the vehicle has left`,
    );
  }
  const reportedAt = typeof body.reportedAt === "string" ? body.reportedAt : "";
  if (!reportedAt || Number.isNaN(new Date(reportedAt).getTime()))
    return validationFailed("reportedAt", "must not be null");
  if (toMinute(reportedAt) < toMinute(load.dispatchedAt))
    return validationFailed("reportedAt", "must not be before the vehicle left");
  if (new Date(reportedAt).getTime() > Date.now() + 5 * 60_000)
    return validationFailed("reportedAt", "must not be in the future");
  if (load.trackingMilestones.some((entry) => entry.milestone === milestone)) {
    return fail(
      409,
      "TRACKING_MILESTONE_ALREADY_RECORDED",
      `Milestone ${milestone} of load ${load.code} is already recorded`,
    );
  }
  load.trackingMilestones.push({
    milestone,
    reportedAt: new Date(reportedAt).toISOString(),
    recordedAt: stamp(),
    recordedBy: MOCK_DISPATCHER,
    recordedByName: MOCK_DISPATCHER,
  });
  load.version += 1;
  return detail(state, load);
}
