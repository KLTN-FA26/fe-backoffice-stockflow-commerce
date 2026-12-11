/**
 * Mock chuyến xe — ghi mốc hành trình (BE `Dispatching.recordTrackingMilestone`, BE #569). Đặt xe / huỷ đặt xe / nhập tài xế /
 * bắt đầu xếp đã bỏ (XR-2, hợp đồng P2): phân xe & tài xế ở `mock-dispatch-assignment.ts`.
 */

import { MOCK_DISPATCHER, type DispatchState, type MockLoad } from "./mock-dispatch-store";
import { loadDetailView } from "./mock-dispatch-view";
import { fail, ok, validationFailed } from "./mock-route-utils";

import type { MockResponseShape } from "./mock-route-utils";

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const stamp = () => new Date().toISOString();
const detail = (state: DispatchState, load: MockLoad) => ok(loadDetailView(state, load));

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
