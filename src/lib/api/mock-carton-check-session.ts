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
  /** Phiên bản nhãn đã IN (BE-1 `label_printed_version`, 1..labelVersion); khác `labelVersion` = "Cần in lại nhãn". */
  labelPrintedVersion?: number;
  /** Lúc in phiên bản nhãn hiện tại (BE `labelPrintedAt`). */
  labelPrintedAt?: string;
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

/** Lần in bộ mẫu in gần nhất (BE-1 `pack_print_set`). */
export interface MockPrintSet {
  printedAt: string;
  printedByName?: string;
  count: number;
}

export interface MockCheckSession {
  taskId: string;
  orderNumber: string;
  printSet?: MockPrintSet;
  /** Mọi lần in bộ mẫu in, cũ trước (BE `printSetHistory`). */
  printSetHistory?: MockPrintSet[];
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

/** BE-1: thùng phải in (lại) nhãn trước "Đã kiểm thùng": nhãn kiểu cũ, hoặc phiên bản nhãn hiện tại chưa in. */
export const needsMockReprint = (carton: MockCarton): boolean =>
  carton.legacyLabel === true ||
  (carton.labelVersion > 0 && carton.labelPrintedVersion !== carton.labelVersion);

/** BE (SPEC §3): `^(.+-C\d+)-V(\d+)$`; anh chốt 02/12: bỏ `-V<n>` thì coi là bản mới nhất. Không phân biệt hoa thường. */
export const BARCODE = /^(.+-C\d+)(?:-V(\d+))?$/i;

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
export function labelOwner(session: MockCheckSession, code: string): MockCarton | undefined {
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
 * BE `CartonCheck.reprint` (SPEC 02/12 §1.3; BE-1 04/12/2026): mọi thùng đã có nhãn, chưa loại; `fromVersion` đã qua → không
 * đổi gì (gửi lại); mỗi lần +1 phiên bản, nhãn cũ vô hiệu, thùng "Cần in lại nhãn" tới khi in (phiên bản đã in ở lại cũ).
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

/** BE `CartonCheck.markPrinted`: phiên bản nhãn hiện tại của các thùng này đã in (người, lúc). */
export function markMockPrinted(cartons: readonly MockCarton[], at: string): void {
  for (const carton of cartons) {
    carton.labelPrintedVersion = carton.labelVersion;
    carton.labelPrintedAt = at;
    carton.legacyLabel = false;
  }
}

/** Thùng chưa loại, chưa vào shipment — thứ "In bộ mẫu in" in và "Đã kiểm thùng" gom thành shipment. */
export const mockToShip = (session: MockCheckSession): MockCarton[] =>
  session.cartons.filter((c) => c.status !== "REMOVED" && !c.shipmentId);

/**
 * BE `CartonCheck.printSet` (BE-1): phát nhãn còn thiếu (nhãn đã có thì giữ), rồi các thùng chưa loại, chưa bàn giao
 * (chưa vào shipment, hoặc shipment còn chờ xuất) được in ở phiên bản hiện tại và phiên ghi lần in. Không thùng nào để in → 409 `LABEL_NOT_PRINTED`; phiên chưa bắt đầu /
 * đã huỷ → 409 `PACK_STATE_CONFLICT` (route kiểm).
 */
export function printMockSet(
  session: MockCheckSession,
  specs: ReadonlyMap<string, MockCartonSpec>,
  at: string,
  printedByName: string | undefined,
): MockCarton[] {
  issueMockLabels(session, undefined, specs, at);
  // Anh chốt 05/12/2026: in lại được cả sau "Đã kiểm thùng", tới khi lô giao được bàn giao
  const waiting = new Set(
    session.shipments.filter((s) => s.status === "READY_TO_DISPATCH").map((s) => s.shipmentId),
  );
  const toPrint = session.cartons
    .filter((c) => c.status !== "REMOVED" && (!c.shipmentId || waiting.has(c.shipmentId)))
    .filter((c) => c.labelVersion > 0)
    .sort((a, b) => a.packageNo - b.packageNo);
  if (toPrint.length === 0) {
    throw labelError(
      409,
      "LABEL_NOT_PRINTED",
      `No carton of order ${session.orderNumber} has a shipping label to print`,
    );
  }
  markMockPrinted(toPrint, at);
  session.printSet = { printedAt: at, printedByName, count: toPrint.length };
  session.printSetHistory = [...(session.printSetHistory ?? []), session.printSet];
  return toPrint;
}

/**
 * BE `CartonCheck.complete` (BE-1, XUAT3-KT), theo thứ tự: (1) chưa in bộ mẫu in → `PACK_PRINT_SET_NOT_PRINTED`; (2) thùng
 * chưa có nhãn → `LABEL_NOT_PRINTED`; (3) thùng nhãn hiện tại chưa in / nhãn kiểu cũ → `LABEL_REPRINT_NEEDED`; (4) không
 * có thùng → `PACK_NOTHING_TO_SHIP`; (5) thiếu so với dòng đơn: không xin giao một phần → `PACKING_INCOMPLETE`; đơn không
 * cho phép → `PACK_PARTIAL_NOT_ALLOWED`; thiếu ghi chú → 400. Không ai quét thùng.
 */
export function planMockCompletion(
  session: MockCheckSession,
  wanted: ReadonlyMap<string, number>,
  partialRequested: boolean,
  partialAllowed: boolean,
  note: string | undefined,
): CompletionPlan {
  if (!session.printSet) {
    throw new PackError(
      409,
      "PACK_PRINT_SET_NOT_PRINTED",
      `Print the set of labels of order ${session.orderNumber} first`,
    );
  }
  const toShip = mockToShip(session);
  const unlabelled = toShip.filter((c) => c.labelVersion === 0);
  if (unlabelled.length > 0) {
    throw new PackError(
      409,
      "LABEL_NOT_PRINTED",
      `${unlabelled.length} carton(s) have no shipping label yet: ${unlabelled.map((c) => c.lpn).join(", ")}`,
      unlabelled.map((c) => ({
        field: `cartons[${c.lpn}]`,
        message: c.status,
        code: "LabelNotPrinted",
      })),
    );
  }
  const unprinted = toShip.filter(needsMockReprint);
  if (unprinted.length > 0) {
    throw new PackError(
      409,
      "LABEL_REPRINT_NEEDED",
      `${unprinted.length} carton(s) need their label printed: ${unprinted.map((c) => c.lpn).join(", ")}`,
      unprinted.map((c) => ({
        field: `cartons[${c.lpn}]`,
        message: c.status,
        code: "LabelReprintNeeded",
      })),
    );
  }
  if (toShip.length === 0) {
    throw new PackError(
      409,
      "PACK_NOTHING_TO_SHIP",
      `No carton of order ${session.orderNumber} is waiting to ship`,
    );
  }
  // BE `unitsOf`: số cái của dòng trong các thùng chưa loại (đã vào shipment hay sắp vào)
  const unitsOf = (line: string) =>
    session.cartons
      .filter((c) => c.orderLineId === line && c.status !== "REMOVED")
      .reduce((sum, c) => sum + c.quantity, 0);
  const missing = [...wanted].filter(([line, units]) => unitsOf(line) < units);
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

/** BE `ScanPreviewResponse` ("Thử quét"): chỉ field có giá trị (Jackson non_null). */
export interface MockScanPreview {
  kind: "LPN" | "LABEL" | "UNKNOWN";
  code: string;
  lpn?: string;
  labelCode?: string;
  scannedVersion?: number;
  currentVersion?: number;
  current?: boolean;
  orderNumber?: string;
  packageNo?: number;
  sku?: string;
  quantity?: number;
  cartonStatus?: MockCartonStatus;
  shipmentCode?: string;
  inThisContext: boolean;
}

/**
 * BE `ScanPreviews.describe` (BE-1) — CHỈ ĐỌC, không đổi phiên. Mã khớp mã nhãn gốc (`<số đơn>-C<n>`, có hay không `-V<n>`):
 * `LABEL`, phiên bản chưa từng phát → `UNKNOWN`; mã khớp LPN: `LPN`; còn lại `UNKNOWN`. ASSUMPTION (mock-only): mock chỉ biết
 * thùng của phiên này nên mã của đơn khác là `UNKNOWN` (BE thật trả `LPN` / `LABEL` với `inThisContext: false`).
 */
export function previewMockCode(
  session: MockCheckSession,
  raw: string,
  shipmentCodeOf: (shipmentId: string) => string | undefined,
): MockScanPreview {
  const code = raw.trim();
  const unknown: MockScanPreview = { kind: "UNKNOWN", code, inThisContext: false };
  const parsed = BARCODE.exec(code);
  const byLabel = parsed?.[1]
    ? session.cartons.find((c) => c.labelCode.toUpperCase() === parsed[1]?.toUpperCase())
    : undefined;
  const scannedVersion = parsed?.[2] === undefined ? undefined : Number(parsed[2]);
  let carton: MockCarton | undefined;
  let kind: "LPN" | "LABEL" = "LPN";
  if (byLabel) {
    if (byLabel.labelVersion === 0 || (scannedVersion ?? 0) > byLabel.labelVersion) return unknown;
    carton = byLabel;
    kind = "LABEL";
  } else {
    carton = session.cartons.find((c) => sameLpn(c.lpn, code));
  }
  if (!carton) return unknown;
  return {
    kind,
    code,
    lpn: carton.lpn,
    labelCode: carton.labelCode,
    scannedVersion: kind === "LABEL" ? scannedVersion : undefined,
    currentVersion: carton.labelVersion > 0 ? carton.labelVersion : undefined,
    current:
      kind === "LABEL"
        ? scannedVersion === undefined || scannedVersion === carton.labelVersion
        : undefined,
    orderNumber: session.orderNumber,
    packageNo: carton.packageNo,
    sku: carton.sku,
    quantity: carton.quantity,
    cartonStatus: carton.status,
    shipmentCode: carton.shipmentId ? shipmentCodeOf(carton.shipmentId) : undefined,
    inThisContext: true,
  };
}
