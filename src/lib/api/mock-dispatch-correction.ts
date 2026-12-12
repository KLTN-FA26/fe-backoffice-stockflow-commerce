/**
 * Mock "Sửa kết quả giao" của Quản lý kho — hợp đồng P6 (`plan-giao-hang/P6-api-contract.md`; docs 09 §4.3 bước 10, §5.1):
 * `OutcomeCorrectionRequest` {outcome, version, reason, evidenceUploadIds 1–5, reservation?, failureReason?, failureNote?,
 * cartons?, incidents?}. Chiều: đã giao ↔ có ngoại lệ ↔ giao thất bại, có ngoại lệ → có ngoại lệ (bộ thùng khác). Cùng luật thùng
 * / sự cố như nhập thay (P5). Bản ghi của tài xế không đổi: kết quả mới ghi vào `deliveryRecord.current`, lần sửa vào
 * `corrections[]` (mới nhất trước). Mock không biết đơn đã hoàn tất / thùng đã nhập Hàng hoàn (ORDER_COMPLETED / RETURNED_CARTON
 * chỉ BE trả).
 */

import {
  cartonError,
  cartonsIn,
  cartonView,
  filesIn,
  filesInvalid,
  filesOf,
  incidentOf,
  incidentRequired,
  labelIn,
  list,
  REASONS,
  RETIRED,
  text,
} from "./mock-dispatch-delivery-record";
import { MOCK_WAREHOUSE_MANAGER } from "./mock-dispatch-store";
import { shipmentDetailView } from "./mock-dispatch-view";
import { fail, ok, optimisticLock, validationFailed } from "./mock-route-utils";

import type { CartonIn } from "./mock-dispatch-delivery-record";
import type { DispatchState, MockShipment } from "./mock-dispatch-store";
import type { MockResponseShape } from "./mock-route-utils";

type Outcome = "DELIVERED" | "DELIVERED_WITH_EXCEPTIONS" | "DELIVERY_FAILED";
const TARGETS: Record<string, readonly Outcome[]> = {
  DELIVERED: ["DELIVERED_WITH_EXCEPTIONS", "DELIVERY_FAILED"],
  DELIVERED_WITH_EXCEPTIONS: ["DELIVERED", "DELIVERED_WITH_EXCEPTIONS", "DELIVERY_FAILED"],
  DELIVERY_FAILED: ["DELIVERED", "DELIVERED_WITH_EXCEPTIONS"],
};
const isOutcome = (value: string): value is Outcome =>
  value === "DELIVERED" || value === "DELIVERED_WITH_EXCEPTIONS" || value === "DELIVERY_FAILED";
const records = (value: unknown) =>
  list(value).map((raw) => (raw ?? {}) as Record<string, unknown>);

/** Kết quả hiện hành: `deliveryRecord.current` hoặc bản ghi của tài xế; lô không bản ghi → theo trạng thái. */
function currentOf(shipment: MockShipment) {
  const record = shipment.deliveryRecord;
  const now = (record?.current ?? record) as Record<string, unknown> | null | undefined;
  const received = typeof now?.receivedCartons === "number" ? now.receivedCartons : null;
  return {
    cartons: records(now?.cartons),
    received: received ?? (shipment.status === "DELIVERED" ? shipment.parcels.length : 0),
  };
}

const sameCartons = (current: Record<string, unknown>[], next: CartonIn[]) =>
  next.every((c) => {
    const now = current.find((n) => n.packageId === c.packageId);
    return (
      !!now &&
      now.outcome === c.outcome &&
      (c.outcome !== "REFUSED" || text(now.refusalReason) === c.refusalReason)
    );
  });

export function correctOutcome(
  state: DispatchState,
  shipment: MockShipment,
  body: Record<string, unknown>,
): MockResponseShape {
  const outcome = text(body.outcome);
  if (!isOutcome(outcome)) return validationFailed("outcome", "unknown outcome");
  const why = text(body.reason);
  if (!why || why.length > 500) return validationFailed("reason", "required, at most 500");
  const reason = text(body.failureReason);
  if (RETIRED.includes(reason)) return fail(400, "DELIVERY_REASON_RETIRED", `${reason} is retired`);
  const targets = TARGETS[shipment.status];
  if (!targets) {
    return fail(409, "DELIVERY_CORRECTION_NOT_ALLOWED", `Shipment is ${shipment.status}`);
  }
  if (typeof body.version === "number" && body.version !== shipment.version)
    return optimisticLock();
  if (!targets.includes(outcome)) {
    return fail(400, "DELIVERY_CORRECTION_NOTHING_CHANGED", "Same outcome as the current one");
  }
  const failed = outcome === "DELIVERY_FAILED";
  if (failed && !REASONS.includes(reason))
    return validationFailed("failureReason", "a failed delivery says why");
  if (failed && reason === "OTHER" && !text(body.failureNote))
    return validationFailed("failureNote", "OTHER needs a note");
  const files = filesOf(shipment.shipmentId, body.evidenceUploadIds, 1);
  if (!files) return filesInvalid("1-5 files uploaded for this shipment");
  const withCartons = outcome === "DELIVERED_WITH_EXCEPTIONS" || (failed && reason === "REFUSED");
  const cartons = withCartons ? cartonsIn(body.cartons) : [];
  const current = currentOf(shipment);
  const kept = current.cartons
    .filter((c) => c.outcome === "REFUSED" && list(c.photos).length > 0)
    .map((c) => text(c.packageId));
  const refused = withCartons ? cartonError(shipment, cartons, failed, kept) : null;
  if (refused) return refused;
  if (shipment.status === outcome && sameCartons(current.cartons, cartons)) {
    return fail(400, "DELIVERY_CORRECTION_NOTHING_CHANGED", "Same cartons as the current ones");
  }
  const load = shipment.loadId ? state.loads.get(shipment.loadId) : undefined;
  const drafts = records(body.incidents);
  const uncovered = incidentRequired(load, cartons, drafts);
  if (uncovered) return uncovered;

  const at = new Date().toISOString();
  const countOf = (o: string) => cartons.filter((c) => c.outcome === o).length;
  const all = shipment.parcels.length;
  const receivedAfter = outcome === "DELIVERED" ? all : countOf("RECEIVED");
  const nextCartons = cartons.map((c) =>
    cartonView(
      shipment,
      c,
      records(current.cartons.find((n) => n.packageId === c.packageId)?.photos),
    ),
  );
  if (shipment.deliveryRecord) {
    shipment.deliveryRecord = {
      ...shipment.deliveryRecord,
      current: {
        status: outcome,
        cartons: nextCartons,
        receivedCartons: receivedAfter,
        refusedCartons: outcome === "DELIVERED" ? 0 : countOf("REFUSED"),
        missingCartons: outcome === "DELIVERED" ? 0 : countOf("MISSING"),
      },
    };
  }
  shipment.corrections = [
    {
      correctionId: crypto.randomUUID(),
      fromStatus: shipment.status,
      toStatus: outcome,
      receivedBefore: current.received,
      receivedAfter,
      cartonOutcomesChanged: withCartons || current.cartons.length > 0,
      reason: why,
      failureReason: failed ? reason : undefined,
      correctedAt: at,
      correctedByName: MOCK_WAREHOUSE_MANAGER,
      files,
    },
    ...(shipment.corrections ?? []),
  ];
  shipment.status = outcome;
  shipment.failureReason = failed ? reason : null;
  shipment.failureNote = failed ? text(body.failureNote) || null : null;
  shipment.undoneDeliveredAt = null;
  shipment.version += 1;
  shipment.timeline.push({
    status: outcome,
    occurredAt: at,
    recordedByName: MOCK_WAREHOUSE_MANAGER,
    note: why,
  });
  if (load) {
    const label = labelIn(shipment);
    const photos = filesIn(shipment);
    load.incidents = [
      ...(load.incidents ?? []),
      ...drafts.map((d) =>
        incidentOf(d, label, shipment.code, at, false, photos(d.photoUploadIds)),
      ),
    ];
  }
  return ok(shipmentDetailView(state, shipment));
}
