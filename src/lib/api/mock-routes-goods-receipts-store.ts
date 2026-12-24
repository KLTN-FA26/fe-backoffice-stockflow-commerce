/**
 * Store in-memory cho mock goods receipt (BE PR #62), chỉ dùng khi USE_MOCK=true.
 *
 * Phiếu seed sinh từ store PO mock — tức là phiếu mua hàng cũ (`receiptType = PURCHASE`) mà BE vẫn cho đọc sau
 * 4A-8; thùng của chúng là nguồn tồn kho mock (`mock-receipt-cartons`). Record giữ field dòng PO cũ để seed tồn
 * kho; response đi qua `toReceiptView`. Không còn QC ở kho (docs 03 BR-07, BE 0f076baf): dòng không mang cờ / tiến
 * độ / kết luận QC. Không có phiếu nào nằm ở CONFIRMED: BE rời trạng thái
 * đó ngay trong transaction xác nhận (GoodsReceiptStatus javadoc).
 */

import { beError, beOk, getPoStore, readRouteId } from "./mock-routes-purchase-orders-store";
import {
  cartonLineView,
  MOCK_CARTON_FACTOR,
  nextLpn,
  resetMockCartons,
} from "./mock-receipt-cartons";

import type { MockReceiptPackage } from "./mock-receipt-cartons";
import type { MockBePo } from "./mock-routes-purchase-orders-store";

export type MockReceiptStatus =
  "DRAFT" | "PENDING_APPROVAL" | "CONFIRMED" | "IN_PUTAWAY" | "CLOSED" | "CANCELLED";

export interface MockReceiptLine {
  id: string;
  /** null trên phiếu không có PO (BR-RCP-002): dòng gọi hàng bằng SKU. */
  purchaseOrderLineId: string | null;
  purchaseOrderLineNo: number | null;
  inventoryItemId: string;
  sku: string | null;
  quantity: number;
  lotNumber: string | null;
  expiryDate: string | null;
  locationCode: string;
  note: string | null;
  quantityForPutaway: number;
  /** SCRUM-473: đơn vị đóng gói của các thùng (null = dòng lẻ). */
  unitOfMeasure?: string | null;
  /** SCRUM-473: thùng của dòng, kể cả VOID (view lọc bỏ — `cartonLineView`). */
  packages?: MockReceiptPackage[];
  /** SCRUM-566: dòng Đơn sản xuất của phiếu theo Đơn sản xuất (BE 4A-5). */
  productionOrderLineId?: string | null;
  /** SCRUM-566: số thùng đặt / số cái chuẩn mỗi thùng của dòng Đơn sản xuất — dựng `production` của view. */
  orderedCartons?: number;
  unitsPerCarton?: number;
}

/** Dòng Điều phối sản xuất bàn giao kèm phiếu (BE `ordering.production_order_receipt_line`). */
export interface MockHandoverLine {
  productionOrderLineId: string;
  sku: string;
  handedOverCartons: number;
}

export interface MockReceipt {
  id: string;
  number: string;
  /** null trên phiếu không có PO (BR-RCP-002, SCRUM-478). */
  purchaseOrderId: string | null;
  purchaseOrderNumber: string | null;
  warehouseId: string;
  supplierId?: string | null;
  supplierName?: string | null;
  withoutPurchaseOrder?: boolean;
  blindReason?: string | null;
  /** PO gắn bổ sung — chỉ tham chiếu (owner NOPO-ATTACH). */
  referencedPurchaseOrderId?: string | null;
  referencedPurchaseOrderNumber?: string | null;
  status: MockReceiptStatus;
  deliveryNote: string | null;
  note: string | null;
  receivedAt: string;
  receivedBy: string;
  confirmedAt: string | null;
  confirmedBy: string | null;
  closedAt: string | null;
  lines: MockReceiptLine[];
  /** SCRUM-566: phiếu theo Đơn sản xuất (`receiptType = PRODUCTION`); thiếu = phiếu mua hàng cũ. */
  productionOrderId?: string | null;
  productionOrderCode?: string | null;
  /** Có dòng = phiếu mở bằng bàn giao; thiếu = kho tự lập. */
  handover?: MockHandoverLine[];
  workshopId?: string;
  workshopCode?: string;
  workshopName?: string;
}

/* ── Kho & khu (chép seed demo BE: db/demo V20260928009000 + V20260929000270) ─ */

export const MOCK_WAREHOUSE_ID = "d99123fd-2997-4751-6bb9-e10a2e6d9949";
export const MOCK_RECEIPT_ACTOR = "mock-user";

export type MockAreaType = "RECEIVING" | "QUARANTINE";

/**
 * BE `warehouse.area` của kho HCM — mã vị trí (location_code) → loại khu. Khu `HCM-QCA01` của thời QC đã thành
 * QUARANTINE và INACTIVE trong seed BE (V20261114000200) nên không có ở đây.
 */
export const MOCK_AREAS: Readonly<Record<string, MockAreaType>> = {
  "HCM-RCV01": "RECEIVING",
  "HCM-QC01": "QUARANTINE",
  "HCM-RTV01": "QUARANTINE",
};

/* ── Chính sách SKU (BE InventoryItemPolicy) ──────────────────────────── */

export interface MockItemPolicy {
  inventoryItemId: string;
  lotTracked: boolean;
  expiryTracked: boolean;
}

/** Lấy cờ lô/hạn dùng từ catalog mock. */
export async function itemPolicy(sku: string): Promise<MockItemPolicy> {
  const { skus } = await import("@/lib/mock-data");
  const found = skus.find((s) => s.skuId === sku);
  return {
    inventoryItemId: `item-${sku}`,
    lotTracked: found?.lotTracking ?? false,
    expiryTracked: found?.expiryTracking ?? false,
  };
}

/** SKU có trong catalog mock không (BE: `inventory.itemPolicy(Sku)` rỗng → `INVENTORY_ITEM_NOT_FOUND`). */
export async function mockSkuExists(sku: string): Promise<boolean> {
  const { skus } = await import("@/lib/mock-data");
  return skus.some((s) => s.skuId === sku);
}

/* ── Seed ────────────────────────────────────────────────────────────── */

let store: Map<string, MockReceipt> | null = null;
let sequence = 0;

const DAY_MS = 24 * 60 * 60 * 1000;
const SEED_BASE = Date.parse("2026-10-09T02:00:00Z");

/** BE `GoodsReceiptRepositoryAdapter#nextNumber`: GR-yyyyMMdd-NNNN theo ngày VN. */
export function nextReceiptNumber(at: string): string {
  sequence += 1;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" })
    .format(new Date(at))
    .replaceAll("-", "");
  return `GR-${day}-${String(sequence).padStart(4, "0")}`;
}

function daysAgo(days: number): string {
  return new Date(SEED_BASE - days * DAY_MS).toISOString();
}

function addDays(iso: string, days: number): string {
  return new Date(Date.parse(iso) + days * DAY_MS).toISOString().slice(0, 10);
}

async function seedLine(
  po: MockBePo,
  index: number,
  quantity: number,
  receivedAt: string,
): Promise<MockReceiptLine> {
  const poLine = po.lines[index];
  if (!poLine) throw new Error(`PO ${po.poNumber} has no line ${index}`);
  const policy = await itemPolicy(poLine.sku);
  return {
    id: crypto.randomUUID(),
    purchaseOrderLineId: poLine.lineId,
    purchaseOrderLineNo: index + 1,
    inventoryItemId: policy.inventoryItemId,
    sku: poLine.sku,
    quantity,
    lotNumber: policy.lotTracked ? `LOT-${poLine.sku}-${receivedAt.slice(5, 10)}` : null,
    expiryDate: policy.expiryTracked ? addDays(receivedAt, 365) : null,
    locationCode: "HCM-RCV01",
    note: null,
    quantityForPutaway: quantity,
  };
}

/**
 * Phiếu In Putaway: hàng đã ghi tồn và đang chờ cất ở khu nhận — như BE sau xác nhận, mỗi thùng IN_STOCK tại
 * `HCM-RCV01` (docs 05 §4.1 bước 1). ASSUMPTION (mock): chia SL dòng thành thùng `MOCK_CARTON_FACTOR` cái, thùng cuối
 * nhận phần dư — đủ để màn Cất hàng có thùng thật để cất.
 */
function waitingCartons(line: MockReceiptLine, receivedAt: string): MockReceiptLine {
  const packages = [];
  for (let left = line.quantity; left > 0; left -= MOCK_CARTON_FACTOR) {
    const units = Math.min(left, MOCK_CARTON_FACTOR);
    const lpn = nextLpn(new Date(receivedAt));
    packages.push({
      // Id theo LPN (LPN seed tất định): link tới nhiệm vụ cất hàng của thùng còn đúng sau khi tải lại trang
      id: `mock-pkg-${lpn}`,
      lpn,
      quantity: units,
      countedAt: receivedAt,
      nominalQty: MOCK_CARTON_FACTOR,
      status: "IN_STOCK" as const,
      locationCode: line.locationCode,
    });
  }
  return { ...line, unitOfMeasure: "CARTON", packages };
}

interface SeedSpec {
  po: MockBePo;
  status: MockReceiptStatus;
  ageDays: number;
  /** [chỉ số dòng PO, SL] */
  lines: readonly (readonly [number, number])[];
}

async function build(spec: SeedSpec): Promise<MockReceipt> {
  const receivedAt = daysAgo(spec.ageDays);
  const confirmed = !["DRAFT", "CANCELLED"].includes(spec.status);
  const seeded = await Promise.all(
    spec.lines.map(([index, qty]) => seedLine(spec.po, index, qty, receivedAt)),
  );
  const lines =
    spec.status === "IN_PUTAWAY" ? seeded.map((line) => waitingCartons(line, receivedAt)) : seeded;
  return {
    id: crypto.randomUUID(),
    number: nextReceiptNumber(receivedAt),
    purchaseOrderId: spec.po.purchaseOrderId,
    purchaseOrderNumber: spec.po.poNumber,
    warehouseId: MOCK_WAREHOUSE_ID,
    status: spec.status,
    deliveryNote: `DN-${spec.po.poNumber.slice(-4)}-${spec.ageDays}`,
    note: null,
    receivedAt,
    receivedBy: MOCK_RECEIPT_ACTOR,
    confirmedAt: confirmed ? receivedAt : null,
    confirmedBy: confirmed ? MOCK_RECEIPT_ACTOR : null,
    closedAt: spec.status === "CLOSED" ? receivedAt : null,
    lines,
  };
}

/** Chia `total` thành các đợt giao (đợt cuối nhận phần dư). */
function split(total: number, parts: number): number[] {
  const base = Math.floor(total / parts);
  return Array.from({ length: parts }, (_, i) =>
    i === parts - 1 ? total - base * (parts - 1) : base,
  );
}

/**
 * Phiếu đã xác nhận cộng lại đúng `quantityReceived` của PO (3 đợt giao: Closed / In Putaway); PO còn mở có thêm
 * DRAFT / CANCELLED để demo đủ trạng thái.
 */
async function seedSpecs(): Promise<SeedSpec[]> {
  const pos = [...(await getPoStore()).values()];
  const specs: SeedSpec[] = [];
  for (const po of pos) {
    const received = po.lines.map((line) => line.quantityReceived);
    // D4: PO nhận đủ là RECEIVED, rồi CLOSED khi đóng đơn.
    const fullyReceived = po.status === "RECEIVED" || po.status === "CLOSED";
    if (received.some((qty) => qty > 0)) {
      const waves = received.map((qty) => split(qty, 3));
      [0, 1, 2].forEach((wave) => {
        specs.push({
          po,
          status: wave < 2 || fullyReceived ? "CLOSED" : "IN_PUTAWAY",
          ageDays: 30 - wave * 7,
          lines: po.lines
            .map((_, index) => [index, waves[index]?.[wave] ?? 0] as const)
            .filter(([, qty]) => qty > 0),
        });
      });
    }
    if (po.status !== "CONFIRMED" && po.status !== "PARTIALLY_RECEIVED") continue;
    const openIndex = po.lines.findIndex((line) => line.openQuantity > 0);
    specs.push({ po, status: "CANCELLED", ageDays: 6, lines: [] });
    specs.push({ po, status: "DRAFT", ageDays: 0, lines: [] });
    if (openIndex >= 0) {
      specs.push({ po, status: "DRAFT", ageDays: 1, lines: [[openIndex, 1]] });
    }
  }
  return specs;
}

export async function getReceiptStore(): Promise<Map<string, MockReceipt>> {
  if (!store) {
    sequence = 0;
    const receipts: MockReceipt[] = [];
    for (const spec of await seedSpecs()) {
      receipts.push(await build(spec));
    }
    store = new Map(receipts.map((receipt) => [receipt.id, receipt]));
  }
  return store;
}

export function resetReceiptMockStore(): void {
  store = null;
  sequence = 0;
  resetMockCartons();
}

/* ── Helpers dùng chung cho routes phiếu ─────────────────────────────── */

/** Phiếu đã xác nhận (đã ghi tồn) — tính vào số thùng Đơn sản xuất đã nhận. */
const CONFIRMED_RECEIPT: readonly MockReceiptStatus[] = ["CONFIRMED", "IN_PUTAWAY", "CLOSED"];

const isOpenHandover = (receipt: MockReceipt) =>
  receipt.status === "DRAFT" && (receipt.handover ?? []).length > 0;

const handedOverOf = (receipt: MockReceipt, lineId: string): number =>
  (receipt.handover ?? []).find((l) => l.productionOrderLineId === lineId)?.handedOverCartons ?? 0;

const countedOf = (receipt: MockReceipt, lineId: string): number =>
  receipt.lines
    .filter((line) => line.productionOrderLineId === lineId)
    .reduce((sum, line) => sum + liveCartonCount(line), 0);

function liveCartonCount(line: MockReceiptLine): number {
  return (line.packages ?? []).filter((p) => p.status !== "VOID").length;
}

/**
 * Thùng của dòng Đơn sản xuất trên các phiếu thoả `include` (bỏ `exceptReceiptId`). Store chưa nạp → 0 (chưa phiếu
 * theo Đơn sản xuất nào: seed chỉ có phiếu mua hàng cũ).
 */
export function productionCartonsOf(
  productionOrderLineId: string,
  include: (status: MockReceiptStatus) => boolean = (status) => CONFIRMED_RECEIPT.includes(status),
  exceptReceiptId?: string,
): number {
  return loadedReceipts()
    .filter((receipt) => receipt.id !== exceptReceiptId && include(receipt.status))
    .reduce((sum, receipt) => sum + countedOf(receipt, productionOrderLineId), 0);
}

const loadedReceipts = (): MockReceipt[] => [...(store?.values() ?? [])];

/**
 * Thùng của dòng mà các phiếu khác đã giữ (BE `production_line_committed_cartons`): bàn giao chờ đếm giữ đúng số đã bàn
 * giao dù kho đếm tới đâu, phiếu khác chưa huỷ giữ số đã đếm.
 */
export function committedCartonsOf(lineId: string, exceptReceiptId?: string): number {
  return loadedReceipts()
    .filter((receipt) => receipt.id !== exceptReceiptId && receipt.status !== "CANCELLED")
    .reduce(
      (sum, receipt) =>
        sum +
        (isOpenHandover(receipt) ? handedOverOf(receipt, lineId) : countedOf(receipt, lineId)),
      0,
    );
}

/** BE `ProductionOrderResponse.Line.awaitingReceiptCartons`: đã bàn giao, kho chưa xác nhận. */
export function awaitingCartonsOf(lineId: string): number {
  return loadedReceipts()
    .filter(isOpenHandover)
    .reduce((sum, receipt) => sum + handedOverOf(receipt, lineId), 0);
}

/** BE `ProductionOrderResponse.openHandovers` của một Đơn sản xuất. */
export function openHandoversOf(productionOrderId: string) {
  return loadedReceipts()
    .filter((receipt) => receipt.productionOrderId === productionOrderId && isOpenHandover(receipt))
    .map((receipt) => ({
      receiptId: receipt.id,
      receiptNumber: receipt.number,
      openedAt: receipt.receivedAt,
      lines: (receipt.handover ?? []).map((line) => ({
        productionOrderLineId: line.productionOrderLineId,
        cartons: line.handedOverCartons,
      })),
    }));
}

/**
 * BE `GoodsReceiptResponse.ProductionLineProgress`: phiếu nháp còn = đặt − phiếu khác giữ − phiếu này, và không quá số
 * bàn giao; phiếu đã xác nhận còn = đặt − đã nhận.
 */
function productionProgress(receipt: MockReceipt, line: MockReceiptLine) {
  const lineId = line.productionOrderLineId;
  if (!receipt.productionOrderId || !lineId) return null;
  const perCarton = line.unitsPerCarton ?? 1;
  const ordered = line.orderedCartons ?? 0;
  const received = productionCartonsOf(lineId);
  const mine = liveCartonCount(line);
  const most = isOpenHandover(receipt) ? handedOverOf(receipt, lineId) : ordered;
  const remaining = Math.max(
    0,
    receipt.status === "DRAFT"
      ? Math.min(ordered - committedCartonsOf(lineId, receipt.id), most) - mine
      : ordered - received,
  );
  return {
    unitsPerCarton: perCarton,
    orderedCartons: ordered,
    receivedCartons: received,
    thisReceiptCartons: mine,
    remainingCartons: remaining,
    orderedUnits: ordered * perCarton,
    receivedUnits: received * perCarton,
    thisReceiptUnits: mine * perCarton,
    remainingUnits: remaining * perCarton,
  };
}

/**
 * Như BE `GoodsReceiptWebMapper#toResponse` sau 4A-9: gắn field thùng của mọi dòng (SCRUM-473) và `receiptType`.
 * Phiếu seed sinh từ PO mock là phiếu mua hàng cũ (`PURCHASE`); phiếu lập ở SCRUM-566 là `PRODUCTION`.
 */
export function toReceiptView(receipt: MockReceipt) {
  return {
    ...receipt,
    receiptType: receipt.productionOrderId ? ("PRODUCTION" as const) : ("PURCHASE" as const),
    handover: (receipt.handover ?? []).map((line) => ({
      ...line,
      countedCartons: countedOf(receipt, line.productionOrderLineId),
    })),
    lines: receipt.lines.map((line) => ({
      ...line,
      ...cartonLineView(line),
      production: productionProgress(receipt, line),
    })),
  };
}

export async function saveReceipt(receipt: MockReceipt) {
  (await getReceiptStore()).set(receipt.id, receipt);
  return beOk(toReceiptView(receipt));
}

export function receiptNotFound(id: string) {
  return beError(404, "GOODS_RECEIPT_NOT_FOUND", `No goods receipt ${id}`);
}

export function invalidReceiptTransition(message: string) {
  return beError(409, "INVALID_RECEIPT_TRANSITION", message);
}

export async function loadReceipt(config: Parameters<typeof readRouteId>[0]) {
  const id = readRouteId(config);
  const receipt = (await getReceiptStore()).get(id);
  return { id, receipt };
}
