/**
 * Shipping — API chuyến nguyên xe (FTL, BE `DispatchController`, PR #162, SCRUM-392). Mọi endpoint cần
 * `fulfillment-dispatch:UPDATE` và kho trong phạm vi dữ liệu; kế hoạch xếp xe phải đã chốt.
 *
 *   POST /fulfillment/loads/{id}/booking              {vehiclePlate, driverName, driverPhone, agreedPrice, note?} → LoadResponse (có `waybillNo` hệ thống cấp, `vehicle`, `bookingNote`)
 *        PLANNED → VEHICLE_BOOKED (đặt lại khi còn VEHICLE_BOOKED = thay thông tin)
 *   PUT  /fulfillment/loads/{id}/driver               {driverName, driverPhone?}   WF4-DRIVER (BE PR #316)
 *        chuyến VEHICLE_BOOKED / LOADING; chỉ tài xế, không đụng mã vận đơn;
 *        409 INVALID_LOAD_TRANSITION (chưa đặt xe / đã huỷ / xe đã rời kho); 400 VALIDATION_FAILED (tên trống)
 *   POST /fulfillment/loads/{id}/booking-cancellation {reason}   → về PLANNED, chỉ trước bàn giao
 *   POST /fulfillment/loads/{id}/tracking-milestones  {milestone: PICKED_UP | IN_TRANSIT, reportedAt}  BE #569, docs 09 §4.5:
 *        Quản lý kho ghi mốc hành trình bên vận chuyển báo lại (`fulfillment-tracking-milestones:UPDATE`); chỉ chuyến DISPATCHED, mỗi
 *        mốc một lần, không sửa / xoá → 200 `LoadResponse` kèm `trackingMilestones`; 400 VALIDATION_FAILED (`reportedAt`
 *        trước lúc xe rời kho / ở tương lai), 409 TRACKING_MILESTONE_LOAD_NOT_DISPATCHED / TRACKING_MILESTONE_ALREADY_RECORDED
 * Bàn giao: `api.ts`; bộ chứng từ, gỡ lô khỏi xe: `handover-docs-api.ts`. Bắt đầu xếp xe, quét, dỡ kiện, huỷ có kiểm soát đã
 * bỏ (SPEC 04/12/2026).
 * Lỗi: 400 VALIDATION_FAILED (từng ô bắt buộc); 409 INVALID_LOAD_TRANSITION, INVALID_LOAD_PLAN_TRANSITION (xem `errors.ts`).
 */

import { api } from "@/lib/api/client";

import { loadPath } from "./api";
import { beLoadSchema } from "./load-schemas";

import type {
  BookLoadInput,
  CancelBookingInput,
  Load,
  RecordDriverInput,
  RecordMilestoneInput,
} from "./types";

/** Đặt xe với bên vận chuyển (bên ngoài hệ thống): ghi bên vận chuyển, biển số, tài xế; chuyến sang VEHICLE_BOOKED. */
export async function bookLoad({ loadId, values }: BookLoadInput): Promise<Load> {
  const { data } = await api.post<unknown>(`${loadPath(loadId)}/booking`, values);
  return beLoadSchema.parse(data);
}

/** Nhập tài xế của xe đã đặt / đang xếp (BE `PUT loads/{id}/driver`): chỉ tên + SĐT tài xế, không đụng mã vận đơn. */
export async function recordDriver({ loadId, values }: RecordDriverInput): Promise<Load> {
  const { data } = await api.put<unknown>(`${loadPath(loadId)}/driver`, values);
  return beLoadSchema.parse(data);
}

/** Đặt xe không thành: chuyến về PLANNED, bên vận chuyển / biển số / tài xế bị xoá, lý do được giữ lại. */
export async function cancelLoadBooking({ loadId, reason }: CancelBookingInput): Promise<Load> {
  const { data } = await api.post<unknown>(`${loadPath(loadId)}/booking-cancellation`, { reason });
  return beLoadSchema.parse(data);
}

/** Ghi một mốc hành trình bên vận chuyển vừa báo (BE `POST loads/{id}/tracking-milestones`): `reportedAt` là Instant ISO. */
export async function recordTrackingMilestone({
  loadId,
  milestone,
  reportedAt,
}: RecordMilestoneInput): Promise<Load> {
  const { data } = await api.post<unknown>(`${loadPath(loadId)}/tracking-milestones`, {
    milestone,
    reportedAt,
  });
  return beLoadSchema.parse(data);
}
