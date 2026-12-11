/**
 * Mock bàn giao + kết quả giao — mã lỗi đúng BE `DispatchService.handOverVehicle` / `DispatchLoad.handOver` / `Shipment`
 * (SPEC 04/12/2026 §4.3): bàn giao bằng bộ chứng từ đã in + tick đủ, không quét, không ký trên máy. Thứ tự: 409 INVALID_LOAD_TRANSITION,
 * 409 OPTIMISTIC_LOCK (`version`), LOAD_NOT_ASSIGNED, LOAD_DRIVER_NOT_ELIGIBLE (hợp đồng P2, BR-23), LOAD_EMPTY, rồi
 * LOAD_DOCUMENTS_NOT_PRINTED / LOAD_DOCUMENTS_OUTDATED, LOAD_DOCUMENTS_NOT_CONFIRMED (`details.missing`), rồi bàn giao là tất cả
 * hoặc không (09 BR-18): có đơn chưa được phép đi → 409 LOAD_HANDOVER_BLOCKED kèm `details.orders`; ghi nhận kết quả theo bảng
 * chuyển trạng thái docs 09 §5.
 */

import { isLastVehicleOf } from "./mock-dispatch-ftl-rules";
import { contentHashOf, driverNoLongerEligible } from "./mock-dispatch-pack";
import { MOCK_COORDINATOR, MOCK_DISPATCHER } from "./mock-dispatch-store";
import { handoverBlocksOf, loadDetailView, shipmentDetailView } from "./mock-dispatch-view";
import { fail, ok, validationFailed } from "./mock-route-utils";

import type { DispatchState, MockLoad, MockShipment } from "./mock-dispatch-store";
import type { MockResponseShape } from "./mock-route-utils";

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const stamp = () => new Date().toISOString();

export function handover(
  state: DispatchState,
  load: MockLoad,
  body: Record<string, unknown>,
): MockResponseShape {
  // Đã bàn giao: trả nguyên chuyến (gọi lại là vô hại)
  if (load.status === "DISPATCHED") return ok(loadDetailView(state, load));
  if (load.status === "PLANNED")
    return fail(409, "LOAD_NOT_ASSIGNED", `Load ${load.code} has no vehicle and driver yet`);
  if (load.status !== "ASSIGNED" && load.status !== "LOADING") {
    return fail(
      409,
      "INVALID_LOAD_TRANSITION",
      `Load ${load.code} is ${load.status}; it cannot be handed over`,
    );
  }
  if (body.version !== load.version) {
    return fail(
      409,
      "OPTIMISTIC_LOCK",
      `Load ${load.code} changed since version ${String(body.version)} (now ${load.version})`,
    );
  }
  if (!load.driverName || !load.vehiclePlate) {
    return fail(409, "LOAD_NOT_ASSIGNED", `Load ${load.code} has no vehicle and driver yet`);
  }
  if (driverNoLongerEligible(load)) {
    return fail(409, "LOAD_DRIVER_NOT_ELIGIBLE", `The driver of load ${load.code} is not eligible`);
  }
  const members = load.shipmentIds
    .map((id) => state.shipments.get(id))
    .filter((s): s is MockShipment => !!s);
  if (members.length === 0)
    return fail(409, "LOAD_EMPTY", `Load ${load.code} has no shipment on its manifest`);
  const pack = load.pack;
  if (!pack) {
    return fail(
      409,
      "LOAD_DOCUMENTS_NOT_PRINTED",
      `Load ${load.code}: print the document pack first`,
    );
  }
  if (body.printId !== pack.printId || pack.hash !== contentHashOf(load)) {
    return fail(
      409,
      "LOAD_DOCUMENTS_OUTDATED",
      `Load ${load.code} changed after its documents were printed`,
      [],
      { printedAt: pack.printedAt },
    );
  }
  const confirmed = new Set(
    Array.isArray(body.confirmedDocuments) ? body.confirmedDocuments.map(String) : [],
  );
  const notTicked = pack.documents.map((d) => d.key).filter((key) => !confirmed.has(key));
  if (notTicked.length > 0) {
    return fail(409, "LOAD_DOCUMENTS_NOT_CONFIRMED", `Tick every document of the pack`, [], {
      missing: notTicked,
    });
  }
  // Tất cả hoặc không: một đơn không được đi thì cả xe bị từ chối, kèm danh sách đơn (số tiền thiếu, đợt giao, ngày mở cửa sổ)
  const blocks = handoverBlocksOf(state, load);
  if (blocks.length > 0) {
    return fail(
      409,
      "LOAD_HANDOVER_BLOCKED",
      `The vehicle cannot be handed over: ${blocks.map((b) => `${b.orderNumber} (${b.reasonCode})`).join(", ")}`,
      [],
      { orders: blocks.map((b) => ({ ...b, amountDue: String(b.amountDue) })) },
    );
  }
  const at = stamp();
  for (const shipment of members) {
    // Lô chở trên nhiều xe chỉ HANDED_OVER ở xe cuối cùng (BE LP-3)
    if (!isLastVehicleOf(state, load, shipment)) continue;
    shipment.status = "HANDED_OVER";
    shipment.handedOverAt = at;
    shipment.version += 1;
    shipment.timeline.push({
      status: "HANDED_OVER",
      occurredAt: at,
      recordedByName: MOCK_DISPATCHER,
      note: null,
    });
  }
  load.status = "DISPATCHED";
  // BE: `load.startLoading(actor, now)` chạy lúc xác nhận (CHECK ck_dispatch_load_loading)
  load.loadingStartedAt ??= at;
  load.dispatchedAt = at;
  load.handoverNote = text(body.note) || null;
  load.version += 1;
  return ok(loadDetailView(state, load));
}

const OUTCOME_TARGETS: Record<string, readonly string[]> = {
  HANDED_OVER: ["DELIVERED", "DELIVERY_FAILED"],
  DELIVERY_FAILED: ["DELIVERED", "RETURNED"],
};
const FAILURE_REASONS = ["CUSTOMER_ABSENT", "REFUSED", "WRONG_ADDRESS", "LOST", "DAMAGED", "OTHER"];

export function recordOutcome(
  state: DispatchState,
  shipment: MockShipment,
  body: Record<string, unknown>,
): MockResponseShape {
  const outcome = text(body.outcome);
  if (!["DELIVERED", "DELIVERY_FAILED", "RETURNED"].includes(outcome)) {
    return validationFailed("outcome", "must match DELIVERED, DELIVERY_FAILED or RETURNED");
  }
  const reason = text(body.failureReason);
  const note = text(body.note);
  if (outcome === "DELIVERY_FAILED") {
    if (!FAILURE_REASONS.includes(reason))
      return validationFailed("failureReason", "a failed delivery says why");
    if (reason === "OTHER" && !note) return validationFailed("note", "OTHER needs a note");
  }
  // Cùng kết quả gửi lại → không đổi gì
  if (shipment.status === outcome) return ok(shipmentDetailView(state, shipment));
  if (!OUTCOME_TARGETS[shipment.status]?.includes(outcome)) {
    return fail(
      409,
      "SHIPMENT_STATE_CONFLICT",
      `Shipment ${shipment.code} is ${shipment.status}; it cannot become ${outcome}`,
    );
  }
  const at = stamp();
  shipment.status = outcome as MockShipment["status"];
  shipment.outcomeAt = at;
  if (outcome === "DELIVERY_FAILED") {
    shipment.failureReason = reason;
    shipment.failureNote = note || null;
  }
  shipment.version += 1;
  shipment.timeline.push({
    status: shipment.status,
    occurredAt: at,
    recordedByName: MOCK_COORDINATOR,
    note: note || null,
  });
  return ok(shipmentDetailView(state, shipment));
}
