/**
 * Mock chuyến xe — nhập thay mốc hành trình (hợp đồng P4 `POST loads/{id}/tracking-milestones`, docs 09 §4.5, BR-51, BR-55, GT-16).
 * Cùng luật như app tài xế: DEPARTED khi chuyến DISPATCHED chưa rời kho; ARRIVED sau DEPARTED cho lô trên chuyến còn HANDED_OVER,
 * một lần mỗi lô; RETURNED sau DEPARTED khi không còn lô HANDED_OVER → chuyến COMPLETED (xe, tài xế rảnh lại). Mốc cũ PICKED_UP /
 * IN_TRANSIT không ghi mới được (400). Chỉ ghi thêm.
 */

import { MOCK_WAREHOUSE_MANAGER } from "./mock-dispatch-store";
import { loadDetailView } from "./mock-dispatch-view";
import { fail, ok, optimisticLock, validationFailed } from "./mock-route-utils";

import type { DispatchState, MockLoad, MockShipment } from "./mock-dispatch-store";
import type { MockResponseShape } from "./mock-route-utils";

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const NOTE_MAX = 500;
const MILESTONES = ["DEPARTED", "ARRIVED", "RETURNED"] as const;
type JourneyCode = (typeof MILESTONES)[number];

const isJourneyCode = (value: string): value is JourneyCode =>
  (MILESTONES as readonly string[]).includes(value);

const membersOf = (state: DispatchState, load: MockLoad): MockShipment[] =>
  load.shipmentIds.map((id) => state.shipments.get(id)).filter((s): s is MockShipment => !!s);

const already = (load: MockLoad, what: string) =>
  fail(
    409,
    "TRACKING_MILESTONE_ALREADY_RECORDED",
    `${what} of load ${load.code} is already recorded`,
  );

/** Lỗi luật mốc (409) hoặc lô của ARRIVED; `null` = ghi được. */
function refusal(
  state: DispatchState,
  load: MockLoad,
  milestone: JourneyCode,
  shipmentId: string,
): MockResponseShape | { shipment: MockShipment } | null {
  const recorded = (code: string) => load.trackingMilestones.some((m) => m.milestone === code);
  if (milestone === "DEPARTED") return recorded("DEPARTED") ? already(load, "DEPARTED") : null;
  if (!recorded("DEPARTED"))
    return fail(409, "TRIP_NOT_DEPARTED", `Load ${load.code} has not departed yet`);
  const members = membersOf(state, load);
  if (milestone === "RETURNED") {
    const pending = members.filter((s) => s.status === "HANDED_OVER").map((s) => s.code);
    return pending.length > 0
      ? fail(409, "TRIP_SHIPMENTS_PENDING", `Load ${load.code} has shipments without outcome`, [], {
          shipmentCodes: pending,
        })
      : null;
  }
  const shipment = members.find((s) => s.shipmentId === shipmentId);
  if (!shipment)
    return fail(409, "SHIPMENT_NOT_ON_TRIP", `Shipment ${shipmentId} is not on load ${load.code}`);
  if (load.trackingMilestones.some((m) => m.milestone === "ARRIVED" && m.shipmentId === shipmentId))
    return already(load, `ARRIVED of ${shipment.code}`);
  if (shipment.status !== "HANDED_OVER")
    return fail(
      409,
      "SHIPMENT_ALREADY_SETTLED",
      `Shipment ${shipment.code} already has an outcome`,
    );
  return { shipment };
}

export function recordMilestone(
  state: DispatchState,
  load: MockLoad,
  body: Record<string, unknown>,
): MockResponseShape {
  const milestone = text(body.milestone).toUpperCase();
  if (!isJourneyCode(milestone))
    return validationFailed("milestone", "must be DEPARTED, ARRIVED or RETURNED");
  const note = text(body.note);
  if (!note) return validationFailed("note", "must not be blank");
  if (note.length > NOTE_MAX) return validationFailed("note", "size must be at most 500");
  const shipmentId = text(body.shipmentId);
  if (milestone === "ARRIVED" && !shipmentId)
    return validationFailed("shipmentId", "is required for ARRIVED");
  if (load.status !== "DISPATCHED") {
    return fail(
      409,
      "TRACKING_MILESTONE_LOAD_NOT_DISPATCHED",
      `Load ${load.code} is ${load.status}: journey milestones are recorded while the trip is under way`,
    );
  }
  if (body.version !== load.version) return optimisticLock();
  const result = refusal(state, load, milestone, shipmentId);
  if (result && !("shipment" in result)) return result;
  const now = new Date().toISOString();
  load.trackingMilestones.push({
    milestone,
    ...(result
      ? { shipmentId: result.shipment.shipmentId, shipmentCode: result.shipment.code }
      : {}),
    recordedAt: now,
    recordedBy: MOCK_WAREHOUSE_MANAGER,
    recordedByName: MOCK_WAREHOUSE_MANAGER,
    enteredOnBehalf: true,
    note,
  });
  if (milestone === "RETURNED") {
    // BR-55: về kho → chuyến COMPLETED; chỉ mục chặn trùng chỉ đếm ASSIGNED / DISPATCHED nên xe, tài xế rảnh lại
    load.status = "COMPLETED";
    load.completedAt = now;
    load.completedByName = MOCK_WAREHOUSE_MANAGER;
    load.completedOnBehalf = true;
  }
  load.version += 1;
  return ok(loadDetailView(state, load));
}
