/**
 * Mock chuyến xe — ghi nhận đặt xe, huỷ đặt xe, bắt đầu xếp, ghi mốc hành trình (BE `DispatchService` / `DispatchLoad`, BE
 * #569): đặt xe là khai báo tay không chọn bên vận chuyển (NC-1), mã vận đơn do hệ thống cấp (NC-2). Bắt đầu xếp trả cảnh
 * báo đơn chưa được phép đi. Dỡ kiện / huỷ có kiểm soát: `mock-dispatch-ftl-rules.ts`.
 */

import { MOCK_DISPATCHER, type DispatchState, type MockLoad } from "./mock-dispatch-store";
import { loadDetailView } from "./mock-dispatch-view";
import { freightMock, recordAgreedPrice } from "./mock-freight-store";
import { nextWaybill } from "./mock-dispatch-waybill-number";
import { fail, ok, validationFailed } from "./mock-route-utils";

import type { MockResponseShape } from "./mock-route-utils";

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const stamp = () => new Date().toISOString();
const detail = (state: DispatchState, load: MockLoad) => ok(loadDetailView(state, load));
const invalid = (load: MockLoad, action: string) =>
  fail(409, "INVALID_LOAD_TRANSITION", `Load ${load.code} is ${load.status}; it cannot ${action}`);

/** Thông tin một lần đặt xe (BE `Dispatching.Booking`): biển số, tài xế, SĐT, giá chưa VAT, ghi chú. */
export interface BookingFields {
  vehiclePlate: string;
  driverName: string;
  driverPhone: string;
  note: string | null;
}

/**
 * Ghi nhận đặt xe lên chuyến (dùng chung cho `POST booking` và nhập file): chuyến PLANNED → VEHICLE_BOOKED. Mã vận đơn do hệ
 * thống cấp MỘT lần lúc đặt (BE `waybill_counter`); đặt lại khi còn VEHICLE_BOOKED giữ mã đang có, huỷ đặt xe thì xoá và mã
 * mới ở lần đặt sau (số thứ tự không lùi).
 */
export function applyBooking(state: DispatchState, load: MockLoad, fields: BookingFields): void {
  load.vehiclePlate = fields.vehiclePlate;
  load.driverName = fields.driverName;
  load.driverPhone = fields.driverPhone;
  load.bookingNote = fields.note;
  load.waybillNo ??= nextWaybill(state, load.warehouseId);
  load.status = "VEHICLE_BOOKED";
  load.ftl.bookedAt = stamp();
  load.ftl.bookedBy = MOCK_DISPATCHER;
  load.version += 1;
}

/**
 * Ghi nhận đặt xe (BE `DispatchService.book`, NC-1): không còn bên vận chuyển; biển số, tài xế, SĐT và giá đã thoả thuận chưa VAT bắt buộc
 * (400 VALIDATION_FAILED theo từng ô), ghi chú tuỳ chọn ≤ 500. 409 INVALID_LOAD_TRANSITION khi đã bắt đầu xếp / đã rời kho / đã huỷ.
 */
export function book(
  state: DispatchState,
  load: MockLoad,
  body: Record<string, unknown>,
): MockResponseShape {
  if (load.status !== "PLANNED" && load.status !== "VEHICLE_BOOKED")
    return invalid(load, "be booked");
  const [plate, driver, phone, note] = [
    text(body.vehiclePlate),
    text(body.driverName),
    text(body.driverPhone),
    text(body.note),
  ];
  if (!plate) return validationFailed("vehiclePlate", "must not be blank");
  if (plate.length > 20) return validationFailed("vehiclePlate", "size must be at most 20");
  if (!driver) return validationFailed("driverName", "must not be blank");
  if (driver.length > 120) return validationFailed("driverName", "size must be at most 120");
  if (!phone) return validationFailed("driverPhone", "must not be blank");
  if (phone.length > 32) return validationFailed("driverPhone", "size must be at most 32");
  if (note.length > 500) return validationFailed("note", "size must be at most 500");
  // VC-11 / Q8: giá đã thoả thuận bắt buộc (400 VALIDATION_FAILED `agreedPrice`)
  const price = recordAgreedPrice(load, body.agreedPrice);
  if ("refusal" in price) return validationFailed("agreedPrice", "must not be null");
  applyBooking(state, load, {
    vehiclePlate: plate,
    driverName: driver,
    driverPhone: phone,
    note: note || null,
  });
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
  // Thông tin đặt xe (mã vận đơn, biển số, tài xế, ghi chú) bị xoá khỏi chuyến; mã đã cấp không dùng lại (09 §4.2 bước 6)
  load.vehiclePlate = null;
  load.bookingNote = null;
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

/** Số phút của `Date` (cắt giây) — BE so thời điểm bên vận chuyển báo với phút xe rời kho. */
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
