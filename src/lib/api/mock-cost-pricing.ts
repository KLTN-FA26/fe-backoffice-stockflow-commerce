/**
 * Mock costing of pricing requests (HOP-DONG-API §4.1–4.3, §2.8): the facts the Accountant prices from, the one unit
 * cost per line it enters, and its "Trả lại Sale". Only these sub-resources are mocked here: the pricing request list
 * and detail belong to the pricing request feature's own mock, which this one never shadows.
 *
 * A request of the pricing request mock (`mock-pricing-request-store.ts`) is costed as it is: its number, customer,
 * address, batches, lines and the coordinator's note, and entering its costs (or returning it) moves that request, so
 * the mock walks request → confirmation → cost → quote. The warehouses and each line's producers are fixed facts (every
 * active one, owner 20/12), the same for every request. Any other id reads as AWAITING_COST with the demo customer's two SKUs;
 * `MOCK_COSTING_REQUEST_ID` is the seeded one. A cost entered saves a sheet of ONE break (minCartons 1) per line in
 * `mock-cost-store.ts`, named after its request.
 */

import { bandOfBreak } from "./mock-cost-sheet-views";
import { findMockCostSheetById, saveMockCostSheet } from "./mock-cost-store";
import {
  costMockPricingRequest,
  MOCK_PRICING_PRODUCERS,
  MOCK_PRICING_WAREHOUSES,
  mockIso,
  mockPricingRequests,
  mockUser,
} from "./mock-pricing-request-store";
import { addDays, TSM_SKU, vnDay, XANH_SKU } from "./mock-quote-seed";

import type { PricingRequestStatus } from "@/constants/quote-costing";

import type { MockCostSheetRecord } from "./mock-cost-store";
import type { MockPricingRequest } from "./mock-pricing-request-store";

export const MOCK_COSTING_REQUEST_ID = "0193f0d0-0000-7000-8000-00000000d001";
export const MOCK_ACCOUNTANT = { id: "USER-ACC-01", name: "Kế toán demo" };

type Status = PricingRequestStatus;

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

/** Plates are held by the first producer able to print (a fact of the plate set, not a choice). */
const PRODUCER = MOCK_PRICING_PRODUCERS[0]!;
const CARTON = { lengthMm: 520, widthMm: 420, heightMm: 600, weightKg: 9.5, volumeM3: 0.131 };

const LINES = [
  { lineNo: 1, sku: XANH_SKU, cartons: 100, batchCartons: [40, 60], colours: 2 },
  { lineNo: 2, sku: TSM_SKU, cartons: 50, batchCartons: [20, 30], colours: 3 },
] as const;
const lineId = (requestId: string, lineNo: number) => `${requestId}-L${lineNo}`;

interface CostingLine {
  lineId: string;
  lineNo: number;
  sku: string;
  cartons: number;
  batchCartons: readonly number[];
  colours: number;
}

const requestOf = (id: string): MockPricingRequest | undefined =>
  mockPricingRequests().find((request) => request.id === id);

/** The lines priced: the pricing request's own, else the demo customer's two SKUs. */
function linesOf(id: string): CostingLine[] {
  const request = requestOf(id);
  if (request)
    return request.lines.map((line, index) => ({
      lineId: line.id,
      lineNo: index + 1,
      sku: line.sku,
      cartons: line.cartons,
      batchCartons: line.batchCartons,
      colours: 2,
    }));
  return LINES.map((line) => ({ ...line, lineId: lineId(id, line.lineNo) }));
}

let states = new Map<string, MockCostingState>();

/** Back to the seed (tests). */
export function resetMockCosting(): void {
  states = new Map();
}

/** The request's costing state, created AWAITING_COST on first read. */
export function mockCostingState(id: string): MockCostingState {
  const known = states.get(id);
  const request = requestOf(id);
  if (known && request) return Object.assign(known, followed(request));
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
  return request ? Object.assign(created, followed(request)) : created;
}

/** What the costing step reads off a pricing request of the other mock: its number, status and version. */
const followed = (request: MockPricingRequest) => ({
  requestNumber: request.requestNumber,
  status: request.status as Status,
  version: request.version,
});

const round3 = (n: number) => Math.round(n * 1000) / 1000;

function factsLine(requestId: string, line: CostingLine) {
  const units = line.cartons * 1000;
  return {
    lineId: line.lineId,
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
    producers: MOCK_PRICING_PRODUCERS,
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
  const request = requestOf(id);
  const priced = linesOf(id);
  const lines = priced.map((line) => factsLine(id, line));
  const batchCount = Math.max(...priced.map((line) => line.batchCartons.length), 1);
  const batches = Array.from({ length: batchCount }, (_, k) => {
    const cartons = priced.reduce((sum, l) => sum + (l.batchCartons[k] ?? 0), 0);
    return {
      batchNo: k + 1,
      cartons,
      volumeM3: round3(cartons * CARTON.volumeM3),
      weightKg: cartons * CARTON.weightKg,
    };
  });
  const cartons = priced.reduce((sum, l) => sum + l.cartons, 0);
  const customer = request
    ? {
        id: String(request.customerId),
        code: String(request.customerCode ?? ""),
        name: String(request.customerName),
      }
    : { id: "c0000000-0000-4000-8000-000000000001", code: "KH-DEMO", name: "Công ty TNHH Demo" };
  const feasibility = request?.feasibility;
  const copyText = [
    `Yêu cầu ${state.requestNumber} - ${customer.name}`,
    `Giao đến: 12 Nguyễn Trãi, Thanh Xuân, Hà Nội`,
    "Kho:",
    ...MOCK_PRICING_WAREHOUSES.map((w) => `- ${w.name} - ${w.address}`),
    ...lines.flatMap((l) => [
      `${l.lineNo}. ${l.sku}: ${l.cartons} thùng x ${l.unitsPerCarton} cái, ${l.printMethodName}`,
      "   Xưởng in được:",
      ...l.producers.map((p) => `   - ${p.name} - ${p.address}`),
    ]),
  ].join("\n");
  return {
    pricingRequestId: id,
    requestNumber: state.requestNumber,
    status: state.status,
    version: state.version,
    customer,
    deliveryAddress: request?.deliveryAddress ?? {
      addressId: "a7c00000-0000-4000-8000-000000000001",
      recipientName: "Nguyễn Thị Khách",
      phone: "0901234567",
      line1: "12 Nguyễn Trãi",
      wardCode: "00001",
      countryCode: "VN",
      label: "12 Nguyễn Trãi, Thanh Xuân, Hà Nội",
    },
    batchCount,
    deliveryDates: Array.isArray(request?.deliveryDates)
      ? (request.deliveryDates as string[])
      : [addDays(vnDay(), 20), addDays(vnDay(), 40)].slice(0, batchCount),
    batches,
    feasibilityNote: feasibility?.note ?? null,
    belowMoqNote: typeof request?.belowMoqNote === "string" ? request.belowMoqNote : null,
    warehouses: MOCK_PRICING_WAREHOUSES,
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
  const lines = linesOf(id).flatMap((line) => {
    const sheet = findMockCostSheetById(state.sheetIds[line.lineId] ?? "");
    return sheet ? [costLine(line.lineId, sheet)] : [];
  });
  return { pricingRequestId: id, status: state.status, version: state.version, lines };
}

function costLine(lineKey: string, sheet: MockCostSheetRecord) {
  const cost = sheet.breaks[0]!;
  const band = bandOfBreak(sheet, cost);
  return {
    lineId: lineKey,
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
  for (const line of linesOf(id)) {
    const key = line.lineId;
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
  costMockPricingRequest(id);
  return mockPricingCosts(id);
}

/** "Trả lại Sale" (§2.8): the request of the pricing request mock turns RETURNED from the costing step too. */
export function mockReturnCosting(id: string, reason: string): MockCostingState {
  const state = mockCostingState(id);
  Object.assign(state, { status: "RETURNED", version: state.version + 1, returnReason: reason });
  const request = requestOf(id);
  if (request)
    Object.assign(request, {
      status: "RETURNED",
      returned: {
        at: mockIso(),
        by: mockUser(MOCK_ACCOUNTANT.id, MOCK_ACCOUNTANT.name),
        reason,
        from: "COSTING",
      },
      version: request.version + 1,
    });
  return mockCostingState(id);
}

/** The ids of the request's lines, in order (the entry must name each once). */
export const mockCostingLineIds = (id: string) => linesOf(id).map((line) => line.lineId);
