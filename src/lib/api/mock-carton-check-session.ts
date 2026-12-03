/**
 * Mock trạm kiểm thùng — luật của một phiên kiểm thùng, chép từ BE `CartonCheck` (4C-6, docs 08). Thuần: không đọc
 * order / store / auth; lỗi ném `PackError` (route đổi thành `errorCode` BE).
 */

import { PackError } from "./mock-pack-error";

export type MockCartonStatus = "TO_CHECK" | "CHECKED" | "LABELED" | "REMOVED";

export interface MockCarton {
  packageId: string;
  packageNo: number;
  labelCode: string;
  lpn: string;
  pickLineId: string;
  orderLineId: string;
  sku: string;
  lotNumber?: string;
  quantity: number;
  status: MockCartonStatus;
  checkedAt?: string;
  labeledAt?: string;
  labelVersion: number;
  /** Phiên bản nhãn đã quét ở ô dưới (SPEC 02/12 §2 `label_verified_version`); khác `labelVersion` = cần quét lại. */
  labelVerifiedVersion?: number;
  labelVerifiedAt?: string;
  /** Nhãn kiểu cũ cần in lại (SPEC §2 `legacy_label`). */
  legacyLabel?: boolean;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  weightKg?: number;
  dimWeightKg?: number;
  rotatable: boolean;
  shipmentId?: string;
  removalReason?: "DAMAGED" | "ORDER_CANCELLED";
  removalNote?: string;
}

export interface MockShipment {
  shipmentId: string;
  code: string;
  status: string;
  packageCount: number;
  partial: boolean;
  partialNote?: string;
  readyAt: string;
  requestId?: string;
}

export interface MockCheckSession {
  taskId: string;
  orderNumber: string;
  startedBy?: string;
  startedByName?: string;
  startedAt?: string;
  completedAt?: string;
  cartons: MockCarton[];
  shipments: MockShipment[];
}

/** Quy cách thùng của SKU (docs 01): kích thước D × R × C (cm), khối lượng thùng đầy (kg), cờ cho phép xoay. */
export interface MockCartonSpec {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  weightKg: number;
  rotatable: boolean;
}

/** BE `stockflow.fulfillment.packing.dim-divisor` (mặc định 6000): quy đổi cm³ → kg (docs 08 BR-09). */
export const DIM_DIVISOR = 6000;

const notInTask = (lpn: string, orderNumber: string) =>
  new PackError(
    409,
    "CARTON_NOT_IN_TASK",
    `Carton ${lpn.trim()} was not picked for order ${orderNumber}: ask the warehouse manager to check the picking and the stock`,
  );

const sameLpn = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase();

/** Mã quét của nhãn đang dán: `<labelCode>-V<labelVersion>` (SPEC 02/12 §3); thùng chưa có nhãn → undefined. */
export const labelBarcodeOf = (carton: MockCarton): string | undefined =>
  carton.labelVersion > 0 ? `${carton.labelCode}-V${carton.labelVersion}` : undefined;

/** Đã quét đúng phiên bản nhãn mới nhất. */
export const isMockVerified = (carton: MockCarton): boolean =>
  carton.labelVersion > 0 && carton.labelVerifiedVersion === carton.labelVersion;

/** BE (SPEC §3): `^(.+-C\d+)-V(\d+)$`; anh chốt 02/12: bỏ `-V<n>` thì coi là bản mới nhất. Không phân biệt hoa thường. */
const BARCODE = /^(.+-C\d+)(?:-V(\d+))?$/i;

export function findMockCarton(session: MockCheckSession, lpn: string): MockCarton {
  const carton = session.cartons.find((candidate) => sameLpn(candidate.lpn, lpn));
  if (!carton) throw notInTask(lpn, session.orderNumber);
  return carton;
}

const removed = (carton: MockCarton) =>
  new PackError(
    409,
    "PACK_STATE_CONFLICT",
    `Carton ${carton.lpn} was removed from the order (${carton.removalReason}); it waits in the put-back queue`,
  );

/** BE `CartonCheck.check`: To Check → Checked; đã Checked / Labeled thì giữ nguyên (BR-05); Removed → 409. */
export function checkMockCarton(session: MockCheckSession, lpn: string, at: string): MockCarton {
  // Mục 6: mã là nhãn của phiên (không phải LPN) → LABEL_SCANNED_AS_LPN, không báo "thùng lạ"
  if (!session.cartons.some((c) => sameLpn(c.lpn, lpn)) && labelOwner(session, lpn)) {
    throw new PackError(409, "LABEL_SCANNED_AS_LPN", "A shipping label code was scanned as an LPN");
  }
  const carton = findMockCarton(session, lpn);
  if (carton.status === "CHECKED" || carton.status === "LABELED") return carton;
  if (carton.status === "REMOVED") throw removed(carton);
  carton.status = "CHECKED";
  carton.checkedAt = at;
  return carton;
}

function measure(carton: MockCarton, spec: MockCartonSpec): void {
  carton.lengthCm = spec.lengthCm;
  carton.widthCm = spec.widthCm;
  carton.heightCm = spec.heightCm;
  carton.weightKg = spec.weightKg;
  carton.rotatable = spec.rotatable;
  carton.dimWeightKg =
    Math.round(((spec.lengthCm * spec.widthCm * spec.heightCm) / DIM_DIVISOR) * 1000) / 1000;
}

/** Thùng có mã nhãn gốc `<labelCode>` khớp mã quét (bất kể phiên bản); không khớp → undefined. */
function labelOwner(session: MockCheckSession, code: string): MockCarton | undefined {
  const parsed = BARCODE.exec(code.trim());
  const base = parsed?.[1]?.toUpperCase();
  return base ? session.cartons.find((c) => c.labelCode.toUpperCase() === base) : undefined;
}

/**
 * BE `CartonCheck.label` sau mục 6 (SPEC 02/12 §2): PHÁT nhãn v1 cho các thùng được chọn, hoặc mọi thùng chưa có nhãn;
 * KHÔNG đổi trạng thái. Thùng Removed được chọn → 409 `PACK_STATE_CONFLICT`; SKU thiếu quy cách → 422
 * `CARTON_SPEC_UNMEASURED` (cả loạt không phát — tất cả hoặc không gì). Gọi lại → không đổi gì.
 */
export function issueMockLabels(
  session: MockCheckSession,
  lpns: readonly string[] | undefined,
  specs: ReadonlyMap<string, MockCartonSpec>,
  at: string,
): MockCarton[] {
  let chosen: MockCarton[];
  if (!lpns || lpns.length === 0) {
    chosen = session.cartons.filter((c) => c.status !== "REMOVED" && c.labelVersion === 0);
  } else {
    const named = new Map<string, MockCarton>();
    for (const lpn of lpns) {
      const carton = findMockCarton(session, lpn);
      if (carton.status === "REMOVED") throw removed(carton);
      named.set(carton.packageId, carton);
    }
    chosen = [...named.values()].filter((c) => c.labelVersion === 0);
  }
  const unmeasured = [...new Set(chosen.filter((c) => !specs.has(c.sku)).map((c) => c.sku))].sort();
  if (unmeasured.length > 0) {
    throw new PackError(
      422,
      "CARTON_SPEC_UNMEASURED",
      `The carton spec of ${unmeasured.join(", ")} declares no size or full weight`,
      unmeasured.map((sku) => ({ field: "sku", message: sku, code: "CartonSpecUnmeasured" })),
    );
  }
  for (const carton of chosen) {
    const spec = specs.get(carton.sku);
    if (spec) measure(carton, spec);
    carton.labelVersion = 1;
    carton.labeledAt = at;
  }
  return chosen;
}

const labelError = (
  status: number,
  code: string,
  message: string,
  details?: Record<string, unknown>,
) => new PackError(status, code, message, [], details);

/**
 * BE `CartonCheck.verifyLabel` (SPEC 02/12 §1.2; anh chốt 02/12: mức khớp EXACT, không đổi chỗ): ghép LPN với mã nhãn.
 * Thứ tự: mã là LPN → mã không đúng dạng / nhãn không thuộc phiên → thùng của nhãn đã loại → nhãn cũ (`LABEL_VOIDED`) →
 * thùng vừa quét đã loại / chưa có nhãn → nhãn của thùng khác (`LABEL_NOT_FOR_CARTON`). Mã thiếu `-V<n>` = bản mới
 * nhất. Đạt: thùng `LABELED` + đã quét phiên bản mới nhất; thùng `TO_CHECK` tự được check trước. Quét lại → không đổi gì.
 */
export function verifyMockLabel(
  session: MockCheckSession,
  lpn: string,
  labelCode: string,
  at: string,
): MockCarton {
  const carton = findMockCarton(session, lpn);
  if (session.cartons.some((c) => sameLpn(c.lpn, labelCode))) {
    throw labelError(409, "LPN_SCANNED_AS_LABEL", "An LPN was scanned as a shipping label code");
  }
  const owner = labelOwner(session, labelCode);
  if (!owner || owner.labelVersion === 0) {
    throw labelError(409, "LABEL_NOT_IN_SESSION", "The label does not belong to this order");
  }
  if (owner.status === "REMOVED") {
    throw labelError(409, "LABEL_CARTON_REMOVED", "The carton of this label was removed");
  }
  const scannedVersion = BARCODE.exec(labelCode.trim())?.[2];
  if (scannedVersion !== undefined && Number(scannedVersion) !== owner.labelVersion) {
    throw labelError(409, "LABEL_VOIDED", "The label was replaced by a newer version", {
      currentVersion: owner.labelVersion,
    });
  }
  if (carton.status === "REMOVED") throw removed(carton);
  if (carton.labelVersion === 0) {
    throw labelError(409, "LABEL_NOT_PRINTED", `Carton ${carton.lpn} has no label yet`);
  }
  if (owner !== carton) {
    throw labelError(409, "LABEL_NOT_FOR_CARTON", `The label belongs to ${owner.lpn}`, {
      lpn: owner.lpn,
    });
  }
  if (carton.status === "TO_CHECK") {
    carton.status = "CHECKED";
    carton.checkedAt = at;
  }
  if (!isMockVerified(carton)) {
    carton.labelVerifiedVersion = carton.labelVersion;
    carton.labelVerifiedAt = at;
  }
  carton.status = "LABELED";
  carton.legacyLabel = false;
  return carton;
}

/**
 * BE `CartonCheck.reprint` sau mục 6 (SPEC 02/12 §1.3): mọi thùng đã có nhãn, chưa loại; `fromVersion` đã qua → không đổi
 * gì (gửi lại); mỗi lần +1 phiên bản, nhãn cũ vô hiệu, thùng phải quét lại cặp (verified ở phiên bản cũ).
 */
export function reprintMockCarton(
  session: MockCheckSession,
  lpn: string,
  fromVersion: number | undefined,
  spec: MockCartonSpec | undefined,
): MockCarton {
  const carton = findMockCarton(session, lpn);
  if (carton.status === "REMOVED") throw removed(carton);
  if (carton.labelVersion === 0) {
    throw labelError(
      409,
      "LABEL_NOT_PRINTED",
      `Carton ${carton.lpn} has no label yet: issue the labels first`,
    );
  }
  if (fromVersion !== undefined && carton.labelVersion > fromVersion) return carton;
  if (spec) measure(carton, spec);
  carton.labelVersion += 1;
  carton.legacyLabel = false;
  return carton;
}

/** BE `CartonCheck.remove`: Removed (hư hỏng); đã Removed → giữ nguyên; đã vào shipment → 409 `PACKAGE_SHIPPED`. */
export function removeMockCarton(
  session: MockCheckSession,
  lpn: string,
  note: string | undefined,
): MockCarton {
  const carton = findMockCarton(session, lpn);
  if (carton.status === "REMOVED") return carton;
  if (carton.shipmentId) {
    throw new PackError(
      409,
      "PACKAGE_SHIPPED",
      `Carton ${carton.lpn} is in a shipment already; it leaves the order only through the shipment`,
    );
  }
  carton.status = "REMOVED";
  carton.removalReason = "DAMAGED";
  carton.removalNote = note?.trim() || undefined;
  return carton;
}

/** Số cái trong các thùng đã dán nhãn của một dòng (đã vào shipment hay chưa). */
export const labeledUnitsOf = (session: MockCheckSession, orderLineId: string): number =>
  session.cartons
    .filter((c) => c.orderLineId === orderLineId && c.status === "LABELED")
    .reduce((sum, c) => sum + c.quantity, 0);

export interface CompletionPlan {
  cartons: MockCarton[];
  partial: boolean;
}

/**
 * BE `CartonCheck.complete`, theo thứ tự docs 08 §4.4 bước 8: (1) còn thùng To Check / Checked → `PACKING_INCOMPLETE`;
 * (2) không có thùng Labeled chưa vào shipment → `PACK_NOTHING_TO_SHIP`; (3) thiếu so với dòng đơn: không xin giao một
 * phần → `PACKING_INCOMPLETE`; đơn không cho phép → `PACK_PARTIAL_NOT_ALLOWED`; thiếu ghi chú → 400.
 */
export function planMockCompletion(
  session: MockCheckSession,
  wanted: ReadonlyMap<string, number>,
  partialRequested: boolean,
  partialAllowed: boolean,
  note: string | undefined,
): CompletionPlan {
  // Mục 6: thùng đã in lại mà chưa quét nhãn mới cũng chưa xong
  const open = session.cartons.filter(
    (c) =>
      c.status === "TO_CHECK" ||
      c.status === "CHECKED" ||
      (c.status === "LABELED" && !isMockVerified(c) && !c.shipmentId),
  );
  if (open.length > 0) {
    throw new PackError(
      409,
      "PACKING_INCOMPLETE",
      `${open.length} carton(s) still to check, scan the label of, or remove: ${open.map((c) => c.lpn).join(", ")}`,
      open.map((c) => ({ field: `cartons[${c.lpn}]`, message: c.status, code: "NotLabeled" })),
    );
  }
  const toShip = session.cartons.filter(
    (c) => c.status === "LABELED" && isMockVerified(c) && !c.shipmentId,
  );
  if (toShip.length === 0) {
    throw new PackError(
      409,
      "PACK_NOTHING_TO_SHIP",
      `No labelled carton of order ${session.orderNumber} waits to ship`,
    );
  }
  const missing = [...wanted].filter(([line, units]) => labeledUnitsOf(session, line) < units);
  if (missing.length > 0) {
    if (!partialRequested) {
      throw new PackError(
        409,
        "PACKING_INCOMPLETE",
        "Cartons are missing; complete in part if the order allows it",
      );
    }
    if (!partialAllowed) {
      throw new PackError(
        409,
        "PACK_PARTIAL_NOT_ALLOWED",
        `Order ${session.orderNumber} does not allow partial delivery: label every carton, or ask Sales to allow partial delivery on the order`,
      );
    }
    if (!note?.trim()) {
      throw new PackError(400, "VALIDATION_FAILED", "A partial completion says why", [
        { field: "note", message: "required for a partial completion" },
      ]);
    }
  }
  return { cartons: toShip, partial: missing.length > 0 };
}
