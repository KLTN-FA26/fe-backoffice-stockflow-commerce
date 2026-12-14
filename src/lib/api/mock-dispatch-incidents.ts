/**
 * Mock huỷ sự cố / sửa thùng của sự cố (hợp đồng P6 §Sự cố; docs 09 §4.3 bước 10, BR-53):
 *   POST loads/{id}/incidents/{incidentId}/cancellation `{reason ≤ 500}` · PUT …/packages `{packageIds ≥ 1}` → `LoadResponse`.
 * Huỷ / bớt thùng làm một thùng thiếu / hư (theo kết quả hiện hành của lô) mất sự cố phủ → 400 DELIVERY_INCIDENT_REQUIRED.
 */

import { ids, list, text } from "./mock-dispatch-delivery-record";
import { loadDetailView } from "./mock-dispatch-view";
import { fail, ok, validationFailed } from "./mock-route-utils";

import type { DispatchState, MockIncident, MockLoad } from "./mock-dispatch-store";
import type { MockResponseShape } from "./mock-route-utils";

const DAMAGE = ["WET", "TORN", "CRUSHED"];

/** Thùng thiếu / từ chối do hư trong kết quả hiện hành của các lô trên chuyến. */
function needingIncident(state: DispatchState, load: MockLoad): string[] {
  return load.shipmentIds.flatMap((id) => {
    const record = state.shipments.get(id)?.deliveryRecord;
    const now = (record?.current ?? record) as Record<string, unknown> | null | undefined;
    return list(now?.cartons)
      .map((raw) => (raw ?? {}) as Record<string, unknown>)
      .filter(
        (c) =>
          c.outcome === "MISSING" ||
          (c.outcome === "REFUSED" && DAMAGE.includes(text(c.refusalReason))),
      )
      .map((c) => text(c.packageId));
  });
}

/** Áp thay đổi lên bản sao danh sách sự cố; còn thùng cần sự cố mà không sự cố chưa huỷ nào phủ → 400. */
function commit(state: DispatchState, load: MockLoad, next: MockIncident[]): MockResponseShape {
  const covered = new Set(
    next.filter((i) => !i.cancelledAt).flatMap((i) => i.packages.map((p) => p.packageId)),
  );
  const packageIds = needingIncident(state, load).filter((id) => !covered.has(id));
  if (packageIds.length > 0) {
    return fail(400, "DELIVERY_INCIDENT_REQUIRED", "Cartons would lose their incident", [], {
      packageIds,
    });
  }
  load.incidents = next;
  load.version += 1;
  return ok(loadDetailView(state, load));
}

/** Sự cố chưa huỷ của chuyến, hoặc lỗi (404 / 409 đã huỷ). */
function find(load: MockLoad, incidentId: string): MockIncident | MockResponseShape {
  const incident = (load.incidents ?? []).find((i) => i.incidentId === incidentId);
  if (!incident) return fail(404, "NOT_FOUND", "No such incident");
  if (incident.cancelledAt) return fail(409, "CONFLICT", "Incident already cancelled");
  return incident;
}

export function cancelIncident(
  state: DispatchState,
  load: MockLoad,
  incidentId: string,
  body: Record<string, unknown>,
): MockResponseShape {
  const reason = text(body.reason);
  if (!reason || reason.length > 500) return validationFailed("reason", "required, at most 500");
  const incident = find(load, incidentId);
  if (!("incidentId" in incident)) return incident;
  const cancelled = { ...incident, cancelledAt: new Date().toISOString(), cancelReason: reason };
  return commit(
    state,
    load,
    (load.incidents ?? []).map((i) => (i.incidentId === incidentId ? cancelled : i)),
  );
}

export function updateIncidentPackages(
  state: DispatchState,
  load: MockLoad,
  incidentId: string,
  body: Record<string, unknown>,
): MockResponseShape {
  const packageIds = ids(body.packageIds);
  const parcels = load.shipmentIds.flatMap((id) => state.shipments.get(id)?.parcels ?? []);
  if (
    packageIds.length === 0 ||
    packageIds.some((id) => !parcels.some((p) => p.packageId === id))
  ) {
    return validationFailed("packageIds", "cartons of this trip");
  }
  const found = find(load, incidentId);
  if (!("incidentId" in found)) return found;
  const label = (id: string) => parcels.find((p) => p.packageId === id)?.labelCode ?? id;
  const packages = packageIds.map((id) => ({ packageId: id, labelCode: label(id) }));
  return commit(
    state,
    load,
    (load.incidents ?? []).map((i) => (i.incidentId === incidentId ? { ...i, packages } : i)),
  );
}
