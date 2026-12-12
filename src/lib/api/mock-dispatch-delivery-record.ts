/**
 * Mock kết quả giao từng thùng + sự cố vận chuyển — mã lỗi đúng hợp đồng P5 (`plan-giao-hang/P5-api-contract.md` §Lỗi; docs 09
 * §4.3, BR-50, BR-52, BR-53, GT-16): Quản lý kho nhập thay `DeliveryRecordRequest` + `onBehalfNote`; ghi sự cố rời trên chuyến.
 * Mock không kiểm `kind` của file, không ghi mốc ARRIVED nhập thay.
 */

import { MOCK_WAREHOUSE_MANAGER } from "./mock-dispatch-store";
import { loadDetailView, shipmentDetailView } from "./mock-dispatch-view";
import { fail, ok, optimisticLock, validationFailed } from "./mock-route-utils";
import { receivedDeliveryUpload } from "./mock-routes-dispatch-files";

import type { DispatchState, MockIncident, MockLoad, MockShipment } from "./mock-dispatch-store";
import type { MockResponseShape } from "./mock-route-utils";

export const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
export const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
export const ids = (value: unknown): string[] => list(value).map(String);
const RESULTS = ["DELIVERED", "DELIVERED_WITH_EXCEPTIONS", "FAILED"];
export const REASONS = ["CUSTOMER_ABSENT", "REFUSED", "WRONG_ADDRESS", "VEHICLE_ISSUE", "OTHER"];
export const RETIRED = ["LOST", "DAMAGED", "LATE"];
const DAMAGE = ["WET", "TORN", "CRUSHED"];
export const filesInvalid = (message: string) => fail(400, "DELIVERY_FILES_INVALID", message);

/** Thùng của lô (`GET …/cartons`) — mock không có SKU / sản phẩm theo thùng. */
export function cartonsView(shipment: MockShipment) {
  return shipment.parcels.map((parcel) => ({
    packageId: parcel.packageId,
    labelCode: parcel.labelCode,
  }));
}

export function filesOf(shipmentId: string, uploadIds: unknown, min: number) {
  const all = ids(uploadIds);
  const found = all.map((id) => receivedDeliveryUpload(shipmentId, id));
  if (all.length < min || all.length > 5 || found.some((file) => !file)) return null;
  return found.filter((file): file is NonNullable<typeof file> => !!file);
}

export interface CartonIn {
  packageId: string;
  outcome: string;
  refusalReason: string;
  note: string;
  photoUploadIds: unknown;
}

/** `keptPhotos` (P6 sửa kết quả): thùng đã "Từ chối" kèm ảnh — giữ "Từ chối" thì không bắt ảnh mới. */
export function cartonError(
  shipment: MockShipment,
  cartons: CartonIn[],
  refusedAll: boolean,
  keptPhotos: readonly string[] = [],
) {
  const known = shipment.parcels.map((p) => p.packageId);
  const sent = cartons.map((c) => c.packageId);
  const missingPackageIds = known.filter((id) => !sent.includes(id));
  const unknownPackageIds = sent.filter((id) => !known.includes(id));
  if (
    missingPackageIds.length > 0 ||
    unknownPackageIds.length > 0 ||
    new Set(sent).size !== sent.length
  ) {
    return fail(400, "DELIVERY_CARTONS_INCOMPLETE", "Cartons do not match the shipment", [], {
      missingPackageIds,
      unknownPackageIds,
    });
  }
  const received = cartons.some((c) => c.outcome === "RECEIVED");
  const exception = cartons.some((c) => c.outcome === "REFUSED" || c.outcome === "MISSING");
  if (refusedAll ? cartons.some((c) => c.outcome !== "REFUSED") : !received || !exception) {
    return fail(
      400,
      "DELIVERY_EXCEPTION_SHAPE",
      "Exceptions need a received and a refused / missing carton",
    );
  }
  for (const carton of cartons.filter((c) => c.outcome === "REFUSED")) {
    if (!["WET", "TORN", "CRUSHED", "WRONG_ITEM"].includes(carton.refusalReason)) {
      return validationFailed("refusalReason", "a refused carton says why");
    }
    const min = keptPhotos.includes(carton.packageId) ? 0 : 1;
    if (!filesOf(shipment.shipmentId, carton.photoUploadIds, min)) {
      return filesInvalid("a refused carton needs photos");
    }
  }
  return null;
}

/** Nhập thay kết quả giao (GT-16): mỗi lô ghi một lần, cùng luật như tài xế. */
export function recordDelivery(
  state: DispatchState,
  shipment: MockShipment,
  body: Record<string, unknown>,
): MockResponseShape {
  const result = text(body.result);
  const reason = text(body.failureReason);
  if (!RESULTS.includes(result)) return validationFailed("result", "unknown result");
  if (!text(body.onBehalfNote))
    return validationFailed("onBehalfNote", "an on-behalf entry says why");
  if (RETIRED.includes(reason)) return fail(400, "DELIVERY_REASON_RETIRED", `${reason} is retired`);
  if (shipment.status !== "HANDED_OVER") {
    return ["READY_TO_DISPATCH", "CANCELLED"].includes(shipment.status)
      ? fail(409, "SHIPMENT_STATE_CONFLICT", `Shipment ${shipment.code} is ${shipment.status}`)
      : fail(409, "SHIPMENT_ALREADY_SETTLED", `Shipment ${shipment.code} already has a result`);
  }
  if (typeof body.version === "number" && body.version !== shipment.version)
    return optimisticLock();
  const failed = result === "FAILED";
  if (failed && !REASONS.includes(reason))
    return validationFailed("failureReason", "a failed delivery says why");
  if (failed && reason === "OTHER" && !text(body.failureNote)) {
    return validationFailed("failureNote", "OTHER needs a note");
  }
  const pod = failed ? [] : filesOf(shipment.shipmentId, body.podUploadIds, 1);
  const evidence = failed ? filesOf(shipment.shipmentId, body.evidenceUploadIds, 1) : [];
  if (!pod || !evidence) return filesInvalid("1-5 files uploaded for this shipment");
  const withCartons = result === "DELIVERED_WITH_EXCEPTIONS" || (failed && reason === "REFUSED");
  const cartons = withCartons ? cartonsIn(body.cartons) : [];
  const refused = withCartons ? cartonError(shipment, cartons, failed) : null;
  if (refused) return refused;
  return applyRecord(state, shipment, body, { result, reason, pod, evidence, cartons });
}

function applyRecord(
  state: DispatchState,
  shipment: MockShipment,
  body: Record<string, unknown>,
  parsed: {
    result: string;
    reason: string;
    pod: { fileId: string }[];
    evidence: { fileId: string }[];
    cartons: CartonIn[];
  },
): MockResponseShape {
  const load = shipment.loadId ? state.loads.get(shipment.loadId) : undefined;
  const drafts = list(body.incidents).map((raw) => (raw ?? {}) as Record<string, unknown>);
  const uncovered = incidentRequired(load, parsed.cartons, drafts);
  if (uncovered) return uncovered;
  const at = new Date().toISOString();
  const { result, reason, cartons } = parsed;
  const label = labelIn(shipment);
  const files = filesIn(shipment);
  shipment.status =
    result === "FAILED" ? "DELIVERY_FAILED" : (result as "DELIVERED" | "DELIVERED_WITH_EXCEPTIONS");
  shipment.outcomeAt = at;
  if (result === "FAILED") {
    shipment.failureReason = reason;
    shipment.failureNote = text(body.failureNote) || null;
  }
  shipment.version += 1;
  shipment.timeline.push({
    status: shipment.status,
    occurredAt: at,
    recordedByName: MOCK_WAREHOUSE_MANAGER,
    note: text(body.onBehalfNote),
  });
  const countOf = (outcome: string) => cartons.filter((c) => c.outcome === outcome).length;
  shipment.deliveryRecord = {
    result,
    recordedAt: at,
    recordedByName: MOCK_WAREHOUSE_MANAGER,
    enteredOnBehalf: true,
    onBehalfNote: text(body.onBehalfNote),
    deliveredOn: result === "FAILED" ? undefined : at.slice(0, 10),
    failureReason: result === "FAILED" ? reason : undefined,
    failureNote: text(body.failureNote) || undefined,
    reservation: text(body.reservation) || undefined,
    podFiles: parsed.pod,
    evidenceFiles: parsed.evidence,
    cartons: cartons.map((c) => cartonView(shipment, c)),
    receivedCartons: withDefault(
      countOf("RECEIVED"),
      result === "DELIVERED",
      shipment.parcels.length,
    ),
    refusedCartons: countOf("REFUSED"),
    missingCartons: countOf("MISSING"),
  };
  if (load) {
    load.incidents = [
      ...(load.incidents ?? []),
      ...drafts.map((d) => incidentOf(d, label, shipment.code, at, false, files(d.photoUploadIds))),
    ];
  }
  return ok(shipmentDetailView(state, shipment));
}

export const labelIn = (shipment: MockShipment) => (id: string) =>
  shipment.parcels.find((p) => p.packageId === id)?.labelCode ?? id;
export const filesIn = (shipment: MockShipment) => (uploadIds: unknown) =>
  ids(uploadIds).flatMap((id) => receivedDeliveryUpload(shipment.shipmentId, id) ?? []);

/** Thùng gửi lên (`cartons[]`) → dạng đã kiểm. */
export function cartonsIn(raw: unknown): CartonIn[] {
  return list(raw).map((item) => {
    const c = (item ?? {}) as Record<string, unknown>;
    return {
      packageId: text(c.packageId),
      outcome: text(c.outcome),
      refusalReason: text(c.refusalReason),
      note: text(c.note),
      photoUploadIds: c.photoUploadIds,
    };
  });
}

/** Thùng đã ghi (dạng `deliveryRecord.cartons[]`). `keep`: ảnh cũ của thùng giữ "Từ chối" mà không gửi ảnh mới (P6). */
export function cartonView(
  shipment: MockShipment,
  c: CartonIn,
  keep: readonly Record<string, unknown>[] = [],
) {
  const fresh = c.outcome === "REFUSED" ? filesIn(shipment)(c.photoUploadIds) : [];
  return {
    packageId: c.packageId,
    labelCode: labelIn(shipment)(c.packageId),
    outcome: c.outcome,
    refusalReason: c.outcome === "REFUSED" ? c.refusalReason : undefined,
    note: c.note || undefined,
    photos: fresh.length > 0 || c.outcome !== "REFUSED" ? fresh : keep,
  };
}

/** BR-53: thùng thiếu / từ chối do hư phải có sự cố (trong lệnh hoặc sự cố chưa huỷ của chuyến) — 400 nếu thiếu. */
export function incidentRequired(
  load: MockLoad | undefined,
  cartons: CartonIn[],
  drafts: Record<string, unknown>[],
): MockResponseShape | null {
  const covered = new Set([
    ...drafts.flatMap((d) => ids(d.packageIds)),
    ...(load?.incidents ?? [])
      .filter((i) => !i.cancelledAt)
      .flatMap((i) => i.packages.map((p) => p.packageId)),
  ]);
  const packageIds = cartons
    .filter(
      (c) =>
        c.outcome === "MISSING" || (c.outcome === "REFUSED" && DAMAGE.includes(c.refusalReason)),
    )
    .map((c) => c.packageId)
    .filter((id) => !covered.has(id));
  if (packageIds.length === 0) return null;
  return fail(400, "DELIVERY_INCIDENT_REQUIRED", "Missing / damaged cartons need an incident", [], {
    packageIds,
  });
}

/** Giao đủ không gửi thùng: mọi thùng là nhận. */
const withDefault = (counted: number, all: boolean, total: number) => (all ? total : counted);

export function incidentOf(
  draft: Record<string, unknown>,
  label: (id: string) => string,
  shipmentCode: string | undefined,
  at: string,
  byManager: boolean,
  photos: MockIncident["photos"],
): MockIncident {
  return {
    incidentId: crypto.randomUUID(),
    type: text(draft.type),
    cause: text(draft.cause),
    shipmentCode,
    packages: ids(draft.packageIds).map((id) => ({ packageId: id, labelCode: label(id) })),
    photos,
    recordedAt: at,
    recordedByName: MOCK_WAREHOUSE_MANAGER,
    enteredByManager: byManager,
  };
}

/** Sự cố rời trên chuyến (BR-53): chuyến đang giao / đã về kho; thùng phải thuộc chuyến. */
export function recordIncident(
  state: DispatchState,
  load: MockLoad,
  body: Record<string, unknown>,
): MockResponseShape {
  if (!["LOST", "DAMAGED", "OTHER"].includes(text(body.type)))
    return validationFailed("type", "unknown type");
  if (!text(body.cause)) return validationFailed("cause", "an incident says what happened");
  if (load.status !== "DISPATCHED" && load.status !== "COMPLETED") {
    return fail(409, "TRIP_NOT_DEPARTED", "The trip has not left the warehouse");
  }
  if (typeof body.version === "number" && body.version !== load.version) return optimisticLock();
  const members = load.shipmentIds.flatMap((id) => state.shipments.get(id) ?? []);
  const parcels = members.flatMap((s) => s.parcels.map((p) => ({ ...p, code: s.code })));
  const packageIds = ids(body.packageIds);
  if (
    packageIds.length === 0 ||
    packageIds.some((id) => !parcels.some((p) => p.packageId === id))
  ) {
    return validationFailed("packageIds", "cartons of this trip");
  }
  const label = (id: string) => parcels.find((p) => p.packageId === id)?.labelCode ?? id;
  const shipmentCode = members.find((s) => s.shipmentId === text(body.shipmentId))?.code;
  load.incidents = [
    ...(load.incidents ?? []),
    incidentOf(body, label, shipmentCode, new Date().toISOString(), true, []),
  ];
  load.version += 1;
  return ok(loadDetailView(state, load));
}
