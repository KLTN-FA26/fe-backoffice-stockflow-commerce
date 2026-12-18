/**
 * Mock costing of pricing requests (HOP-DONG-API §4.1–4.3, §2.8): the facts the Accountant prices from, the one unit
 * cost per line it enters, and its "Trả lại Sale". Only these sub-resources are mocked here: the pricing request list
 * and detail belong to the pricing request feature's own mock, which this one never shadows.
 *
 * Any request id answers: a request this store has not seen yet reads as AWAITING_COST with the demo customer's two SKUs
 * (so ids from the pricing request mock open too); `MOCK_COSTING_REQUEST_ID` is the seeded one. A cost entered saves a
 * sheet of ONE break (minCartons 1) per line in `mock-cost-store.ts`, named after its request.
 */

import { bandOfBreak } from "./mock-cost-sheet-views";
import { findMockCostSheetById, saveMockCostSheet } from "./mock-cost-store";
import { addDays, TSM_SKU, vnDay, XANH_SKU } from "./mock-quote-seed";

import type { MockCostSheetRecord } from "./mock-cost-store";

export const MOCK_COSTING_REQUEST_ID = "0193f0d0-0000-7000-8000-00000000d001";
export const MOCK_ACCOUNTANT = { id: "USER-ACC-01", name: "Kế toán demo" };

type Status = "AWAITING_COST" | "COSTED" | "QUOTED" | "RETURNED";

export interface MockCostingState {
  id: string;
  requestNumber: string;
  status: Status;
  version: number;
  /** lineId → the sheet its cost was saved as. */
  sheetIds: Record<string, string>;
  enteredAt: string | null;
  returnReason: string | null;
}

const WAREHOUSE = {
  id: "a7a00000-0000-4000-8000-000000000001",
  code: "KHO-HN",
  name: "Kho Hà Nội",
  address: "Lô A2, KCN Quang Minh, Mê Linh, Hà Nội",
};
const PRODUCER = {
  id: "a7b00000-0000-4000-8000-000000000001",
  code: "IN-BN",
  name: "Xưởng in Bắc Ninh",
  address: "KCN Quế Võ, Bắc Ninh",
};
const CARTON = { lengthMm: 520, widthMm: 420, heightMm: 600, weightKg: 9.5, volumeM3: 0.131 };

const LINES = [
  { lineNo: 1, sku: XANH_SKU, cartons: 100, batchCartons: [40, 60], colours: 2 },
  { lineNo: 2, sku: TSM_SKU, cartons: 50, batchCartons: [20, 30], colours: 3 },
] as const;
const lineId = (requestId: string, lineNo: number) => `${requestId}-L${lineNo}`;

let states = new Map<string, MockCostingState>();

/** Back to the seed (tests). */
export function resetMockCosting(): void {
  states = new Map();
}

/** The request's costing state, created AWAITING_COST on first read. */
export function mockCostingState(id: string): MockCostingState {
  const known = states.get(id);
  if (known) return known;
  const created: MockCostingState = {
    id,
    requestNumber: id === MOCK_COSTING_REQUEST_ID ? "YCG-20261221-0001" : `YCG-${id.slice(0, 8)}`,
    status: "AWAITING_COST",
    version: 0,
    sheetIds: {},
    enteredAt: null,
    returnReason: null,
  };
  states.set(id, created);
  return created;
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;

function factsLine(requestId: string, line: (typeof LINES)[number]) {
  const units = line.cartons * 1000;
  return {
    lineId: lineId(requestId, line.lineNo),
    lineNo: line.lineNo,
    sku: line.sku,
    productName: "Ly giấy 2 lớp 12 oz",
    variantName: "In logo",
    material: "Giấy PE 2 lớp",
    printMethodCode: "FLEXO",
    printMethodName: "In flexo",
    layout: "Quấn quanh",
    colourCount: line.colours,
    inks: [
      { hex: "#1E5AA8", name: "Pantone 2945 C", white: false, spot: true, special: false },
      { hex: "#FFFFFF", white: true, spot: false, special: false },
    ].slice(0, line.colours),
    plateCount: line.colours,
    plateSet: {
      id: `${requestId}-P${line.lineNo}`,
      status: "IN_USE",
      expired: false,
      plateReuse: "REUSABLE",
      plateCost: 1_500_000,
      feeState: "CHARGEABLE",
      holder: PRODUCER,
    },
    producer: PRODUCER,
    unitsPerCarton: 1000,
    cartons: line.cartons,
    totalUnits: units,
    carton: CARTON,
    totalVolumeM3: round3(line.cartons * CARTON.volumeM3),
    totalWeightKg: line.cartons * CARTON.weightKg,
    batchCartons: [...line.batchCartons],
    files: { printReadyUrl: "https://example.invalid/print-ready.pdf" },
  };
}

/** `CostingFacts` of a request (§4.1). */
export function mockCostingFacts(id: string) {
  const state = mockCostingState(id);
  const lines = LINES.map((line) => factsLine(id, line));
  const batches = [0, 1].map((k) => {
    const cartons = LINES.reduce((sum, l) => sum + l.batchCartons[k]!, 0);
    return {
      batchNo: k + 1,
      cartons,
      volumeM3: round3(cartons * CARTON.volumeM3),
      weightKg: cartons * CARTON.weightKg,
    };
  });
  const cartons = LINES.reduce((sum, l) => sum + l.cartons, 0);
  const copyText = [
    `Yêu cầu ${state.requestNumber} - Công ty TNHH Demo`,
    `Giao đến: 12 Nguyễn Trãi, Thanh Xuân, Hà Nội`,
    `Kho xuất: ${WAREHOUSE.name} - ${WAREHOUSE.address}`,
    `Xưởng in: ${PRODUCER.name} - ${PRODUCER.address}`,
    ...lines.map((l) => `${l.lineNo}. ${l.sku}: ${l.cartons} thùng x ${l.unitsPerCarton} cái`),
  ].join("\n");
  return {
    pricingRequestId: id,
    requestNumber: state.requestNumber,
    status: state.status,
    version: state.version,
    customer: {
      id: "c0000000-0000-4000-8000-000000000001",
      code: "KH-DEMO",
      name: "Công ty TNHH Demo",
    },
    deliveryAddress: {
      addressId: "a7c00000-0000-4000-8000-000000000001",
      recipientName: "Nguyễn Thị Khách",
      phone: "0901234567",
      line1: "12 Nguyễn Trãi",
      wardCode: "00001",
      countryCode: "VN",
      label: "12 Nguyễn Trãi, Thanh Xuân, Hà Nội",
    },
    batchCount: 2,
    deliveryDates: [addDays(vnDay(), 20), addDays(vnDay(), 40)],
    batches,
    warehouse: WAREHOUSE,
    productionNote: "In trước đợt 1, giữ khuôn cho đợt 2",
    producers: [PRODUCER],
    lines,
    totals: {
      cartons,
      units: cartons * 1000,
      volumeM3: round3(cartons * CARTON.volumeM3),
      weightKg: cartons * CARTON.weightKg,
    },
    copyText,
  };
}

/** `PricingCostsResponse` (§4.3) from the sheets the entry saved. */
export function mockPricingCosts(id: string) {
  const state = mockCostingState(id);
  const lines = LINES.flatMap((line) => {
    const sheet = findMockCostSheetById(state.sheetIds[lineId(id, line.lineNo)] ?? "");
    return sheet ? [costLine(id, line.lineNo, sheet)] : [];
  });
  return { pricingRequestId: id, status: state.status, version: state.version, lines };
}

function costLine(requestId: string, lineNo: number, sheet: MockCostSheetRecord) {
  const cost = sheet.breaks[0]!;
  const band = bandOfBreak(sheet, cost);
  return {
    lineId: lineId(requestId, lineNo),
    sku: sheet.sku,
    costSheetId: sheet.id,
    unitCost: cost.unitCost,
    validFrom: sheet.validFrom,
    validUntil: sheet.validUntil,
    origin: sheet.origin,
    enteredBy: MOCK_ACCOUNTANT,
    enteredAt: sheet.enteredAt,
    suggestedUnitPrice: band.suggestedUnitPrice,
    floorUnitPrice: band.floorUnitPrice,
    history: [],
  };
}

/** Saves one sheet per line (one break, minCartons 1) and turns the request COSTED. */
export function mockEnterCosts(
  id: string,
  input: { validUntil: string; note: string | null; costs: Record<string, number> },
) {
  const state = mockCostingState(id);
  const now = new Date().toISOString();
  for (const line of LINES) {
    const key = lineId(id, line.lineNo);
    const sheetId = crypto.randomUUID();
    saveMockCostSheet({
      id: sheetId,
      sku: line.sku,
      breaks: [{ minCartons: 1, unitCost: input.costs[key]! }],
      validFrom: vnDay(),
      validUntil: input.validUntil,
      origin: "ENTERED",
      enteredAt: now,
      note: input.note,
      pricingRequestId: id,
      pricingRequestNumber: state.requestNumber,
    });
    state.sheetIds[key] = sheetId;
  }
  Object.assign(state, { status: "COSTED", version: state.version + 1, enteredAt: now });
  return mockPricingCosts(id);
}

/** The ids of the request's lines, in order (the entry must name each once). */
export const mockCostingLineIds = (id: string) => LINES.map((line) => lineId(id, line.lineNo));
