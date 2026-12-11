/**
 * Mock bộ chứng từ bàn giao của một xe (BE `DocumentPackService`, `DispatchController`; SPEC 04/12/2026 §4.3, §4.3a): lần in
 * gần nhất (`documentPack`), thứ còn thiếu trước khi in (`missingForPack`), in bộ (ghi một lần in), Thử quét (không ghi gì),
 * "Gỡ lô khỏi xe" và các file PDF / Excel giả mở được. Mã lỗi đúng BE: 409 INVALID_LOAD_TRANSITION, LOAD_EMPTY,
 * LOAD_NOT_ASSIGNED, LOAD_DRIVER_NOT_ELIGIBLE (hợp đồng P2), OPTIMISTIC_LOCK, LOAD_REMOVAL_SPLITS_SHIPMENT; 400
 * VALIDATION_FAILED. Mock không có địa chỉ giao / nhãn in lại nên hai thứ đó không nằm trong dấu vết nội dung.
 */

import { driverStillEligible } from "./mock-dispatch-fleet";
import { MOCK_DISPATCHER } from "./mock-dispatch-store";
import { fail, ok, validationFailed } from "./mock-route-utils";

import type { DispatchState, MockLoad, MockPack, MockShipment } from "./mock-dispatch-store";
import type { MockResponseShape } from "./mock-route-utils";

/** In bộ chứng từ / bàn giao được: đã phân xe (BR-23) hoặc chuyến LOADING cũ. */
const ASSIGNED = ["ASSIGNED", "LOADING"];

const membersOf = (state: DispatchState, load: MockLoad): MockShipment[] =>
  load.shipmentIds.map((id) => state.shipments.get(id)).filter((s): s is MockShipment => !!s);

/** Dấu vết nội dung chuyến (BE `contentHash`): lô, kiện đã xếp lên xe, tài xế, biển số — đổi xe / tài xế ⇒ in lại (BR-37). */
export function contentHashOf(load: MockLoad): string {
  return JSON.stringify([
    [...load.shipmentIds].sort(),
    [...load.ftl.placed].sort(),
    load.driverName,
    load.vehiclePlate,
  ]);
}

/** Chưa phân xe & tài xế (BR-23): biển số / tài xế chụp lên chuyến lúc phân (q2; chuyến LOADING cũ cũng có). */
const notAssigned = (load: MockLoad) => !load.vehiclePlate || !load.driverName;

/** Tài xế đã phân không còn hợp lệ (hợp đồng P2 — kiểm lại lúc in / bàn giao). */
export const driverNoLongerEligible = (load: MockLoad): boolean =>
  !!load.assignment && !driverStillEligible(load.assignment.driverUserId);

/** Thứ còn thiếu để in bộ (BE `missingForPack`): ASSUMPTION `DRIVER_NOT_ELIGIBLE` — hợp đồng P2 chưa nêu mã này. */
export function missingForPack(load: MockLoad): string[] {
  if (!ASSIGNED.includes(load.status)) return [];
  return driverNoLongerEligible(load) ? ["DRIVER_NOT_ELIGIBLE"] : [];
}

/** Chứng từ của bộ, theo thứ tự in: 02-VT từng đơn → biên bản → biên bản giao nhận từng lô → sơ đồ xếp. */
function documentsOf(state: DispatchState, load: MockLoad) {
  const members = membersOf(state, load);
  const orders = [...new Map(members.map((s) => [s.orderId, s.orderNumber])).entries()].sort(
    (a, b) => a[1].localeCompare(b[1]),
  );
  return [
    ...orders.map(([orderId, orderNumber]) => ({
      key: `ISSUE_VOUCHER:${orderId}`,
      kind: "ISSUE_VOUCHER",
      refCode: `${load.code}/${orderNumber}`,
    })),
    { key: "MANIFEST", kind: "MANIFEST", refCode: load.code },
    ...[...members]
      .sort((a, b) => a.orderNumber.localeCompare(b.orderNumber) || a.code.localeCompare(b.code))
      .map((s) => ({
        key: `DELIVERY_NOTE:${s.shipmentId}`,
        kind: "DELIVERY_NOTE",
        refCode: s.code,
      })),
    { key: "LOADING_SHEET", kind: "LOADING_SHEET", refCode: load.code },
  ];
}

/** `LoadResponse.documentPack` (bỏ khi chưa in). */
export function packView(load: MockLoad) {
  const pack = load.pack;
  if (!pack) return undefined;
  return {
    printId: pack.printId,
    printedAt: pack.printedAt,
    printedByName: pack.printedByName,
    current: pack.hash === contentHashOf(load),
    documents: pack.documents,
  };
}

/** Giữ chuỗi tối thiểu hợp lệ của một PDF một trang — đủ để mở khi chạy mock. */
export function mockPdf(lines: readonly string[]): Blob {
  const esc = (t: string) => t.replace(/[\\()]/g, (c) => `\\${c}`).replace(/[^\x20-\x7e]/g, "?");
  const body = lines
    .map((l, i) => `BT /F1 10 Tf 40 ${800 - i * 14} Td (${esc(l)}) Tj ET`)
    .join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [4 0 R] /Count 1 >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>",
    `<< /Length ${body.length} >>\nstream\n${body}\nendstream`,
  ];
  let out = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => {
    const offset = out.length;
    out += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([out], { type: "application/pdf" });
}

const file = (data: Blob, name: string): MockResponseShape => ({
  status: 200,
  data,
  headers: { "content-disposition": `attachment; filename="${name}"` },
});

/** `POST loads/{id}/document-pack`: in bộ chứng từ (ghi một lần in). */
export function printPack(state: DispatchState, load: MockLoad): MockResponseShape {
  if (load.status === "PLANNED")
    return fail(409, "LOAD_NOT_ASSIGNED", `Load ${load.code} has no vehicle and driver yet`);
  if (![...ASSIGNED, "DISPATCHED", "COMPLETED"].includes(load.status))
    return fail(409, "INVALID_LOAD_TRANSITION", `Load ${load.code} is ${load.status}`);
  if (membersOf(state, load).length === 0)
    return fail(409, "LOAD_EMPTY", `Load ${load.code} has no shipment on its manifest`);
  // Bản sao sau bàn giao không kiểm lại phân xe (như BE)
  const live = ASSIGNED.includes(load.status);
  if (live && notAssigned(load))
    return fail(409, "LOAD_NOT_ASSIGNED", `Load ${load.code} has no vehicle and driver yet`);
  if (live && driverNoLongerEligible(load))
    return fail(409, "LOAD_DRIVER_NOT_ELIGIBLE", `The driver of load ${load.code} is not eligible`);
  const pack: MockPack = {
    printId: crypto.randomUUID(),
    printedAt: new Date().toISOString(),
    printedByName: MOCK_DISPATCHER,
    hash: contentHashOf(load),
    documents: documentsOf(state, load),
  };
  load.pack = pack;
  return file(
    mockPdf([`Document pack ${load.code}`, ...pack.documents.map((d) => `${d.kind} ${d.refCode}`)]),
    `bo-chung-tu-ban-giao-${load.code}.pdf`,
  );
}

export const manifestPdf = (load: MockLoad): MockResponseShape =>
  file(mockPdf([`Manifest ${load.code}`]), `bien-ban-ban-giao-${load.code}.pdf`);

export const manifestXlsx = (load: MockLoad): MockResponseShape =>
  file(
    new Blob(["PK"], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `bien-ban-ban-giao-${load.code}.xlsx`,
  );

export function issueVoucher(
  state: DispatchState,
  load: MockLoad,
  orderId: string,
): MockResponseShape {
  const member = membersOf(state, load).find((s) => s.orderId === orderId);
  if (!member) return fail(404, "NOT_FOUND", "The order is not on this load");
  return file(
    mockPdf([`Issue voucher ${load.code}/${member.orderNumber}`]),
    `phieu-xuat-kho-${load.code}-${member.orderNumber}.pdf`,
  );
}

/** `GET loads/{id}/scan-preview?code=` — không ghi gì. */
export function scanPreview(state: DispatchState, load: MockLoad, code: string): MockResponseShape {
  const wanted = code.trim();
  if (!wanted || wanted.length > 64) return validationFailed("code", "must be 1-64 characters");
  const upper = wanted.toUpperCase();
  for (const shipment of state.shipments.values()) {
    for (const [index, parcel] of shipment.parcels.entries()) {
      const placedHere = load.ftl.placed.has(parcel.packageId);
      const base = {
        code: wanted,
        labelCode: parcel.labelCode,
        currentVersion: 1,
        orderNumber: shipment.orderNumber,
        packageNo: index + 1,
        cartonStatus: "LABELED",
        shipmentCode: shipment.code,
        inThisContext: placedHere,
        ...(placedHere ? {} : { loadCode: load.code }),
      };
      if (
        upper === parcel.labelCode.toUpperCase() ||
        upper === `${parcel.labelCode}-V1`.toUpperCase()
      )
        return ok({ kind: "LABEL", scannedVersion: 1, current: true, ...base });
      if (upper.startsWith(`${parcel.labelCode}-V`.toUpperCase()))
        return ok({ kind: "LABEL", scannedVersion: 0, current: false, ...base });
    }
  }
  return ok({ kind: "UNKNOWN", code: wanted, inThisContext: false });
}

/**
 * `POST loads/{id}/shipment-removals` (BR-40): gỡ lô khỏi xe đã phân, giữ phân xe, bộ chứng từ thành "đã đổi". Trả lỗi, hoặc
 * `null` khi xong (bên gọi trả chuyến).
 */
export function removeShipments(
  state: DispatchState,
  load: MockLoad,
  body: Record<string, unknown>,
): MockResponseShape | null {
  const ids = Array.isArray(body.shipmentIds) ? body.shipmentIds.map(String) : [];
  if (ids.length === 0) return validationFailed("shipmentIds", "must not be empty");
  if (load.status === "PLANNED")
    return fail(409, "LOAD_NOT_ASSIGNED", `Load ${load.code} has no vehicle and driver yet`);
  if (load.status !== "ASSIGNED")
    return fail(409, "INVALID_LOAD_TRANSITION", `Load ${load.code} is ${load.status}`);
  if (body.expectedVersion !== load.version)
    return fail(
      409,
      "OPTIMISTIC_LOCK",
      `Load ${load.code} changed since version ${String(body.expectedVersion)}`,
    );
  if (ids.some((id) => !load.shipmentIds.includes(id)))
    return validationFailed("shipmentIds", "a shipment is not on the manifest");
  if (ids.length >= load.shipmentIds.length)
    return validationFailed("shipmentIds", "use the unassignment or drop the vehicle");
  const parcels = new Set(
    ids.flatMap((id) => state.shipments.get(id)?.parcels.map((p) => p.packageId) ?? []),
  );
  for (const id of parcels) load.ftl.placed.delete(id);
  load.shipmentIds = load.shipmentIds.filter((id) => !ids.includes(id));
  for (const id of ids) {
    const shipment = state.shipments.get(id);
    if (shipment) shipment.loadId = null;
  }
  load.version += 1;
  // Thành công: bên gọi trả chính chuyến (vẫn ASSIGNED)
  return null;
}
