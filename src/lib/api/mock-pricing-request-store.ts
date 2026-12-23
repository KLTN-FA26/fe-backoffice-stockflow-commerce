/**
 * In-memory pricing requests for USE_MOCK (HOP-DONG-API §2, §3). The seed has one request at each step: waiting for the
 * coordinator's confirmation, returned to Sales, and - walked by `mock-routes-pricing-requests.ts` through the same
 * routes a user takes (`onMockPricingSeed`) - waiting for a cost, costed and quoted. The routes walk any request through
 * every state: confirmed (AWAITING_COST), costed (`costMockPricingRequest`, the accountant's step belongs to the
 * cost-sheet lane), quoted, returned, cancelled, superseded by a revision. No producer or warehouse is ever chosen.
 */

import { findMockCustomer } from "./mock-customer-store";
import { mockPlateWork } from "./mock-plate-work";
import { customerAddresses } from "./mock-quote-address-book";
import { WF02_DEMO_CUSTOMER_ID, XANH_SKU } from "./mock-quote-seed";

const DAY = 86_400_000;
const iso = (offsetMs = 0) => new Date(Date.now() + offsetMs).toISOString();
const user = (id: string, name: string) => ({ id, name });

/** Every ACTIVE warehouse, as the costing facts list them (§4.1): facts, none chosen. */
export const MOCK_PRICING_WAREHOUSES = [
  { id: "wh-mock-hcm", code: "HCM", name: "Kho Hồ Chí Minh", address: "Thủ Đức, TP.HCM" },
  { id: "wh-mock-han", code: "HAN", name: "Kho Hà Nội", address: "Long Biên, Hà Nội" },
];
/** Every ACTIVE producer able to print the demo lines (§4.1); same ids as the producer directory mock. */
export const MOCK_PRICING_PRODUCERS = [
  { id: "producer-mock-a", code: "INA", name: "Xưởng in An Phát", address: "Bình Dương" },
  { id: "producer-mock-b", code: "INB", name: "Xưởng in Bảo Minh", address: "Long An" },
];

export type MockPricingRequest = Record<string, unknown> & {
  id: string;
  requestNumber: string;
  revisionNo: number;
  rootId: string;
  status: string;
  version: number;
  lines: { id: string; sku: string; cartons: number; batchCartons: number[] }[];
  feasibility: {
    confirmedAt: string;
    confirmedBy: { id: string; name: string };
    note: string | null;
  } | null;
  quote: { id: string; quoteNumber: string; status: string; version: number } | null;
};

let requests: MockPricingRequest[] = [];
let sequence = 0;
let afterSeed:
  ((seeded: Record<"awaitingCost" | "costed" | "quoted", MockPricingRequest>) => void) | null =
  null;

export const ACTIONS_BY_STATUS: Record<string, string[]> = {
  AWAITING_ROUTE: ["CONFIRM_FEASIBILITY", "RETURN_ROUTING", "REVISE", "CANCEL"],
  AWAITING_COST: ["ENTER_COSTS", "RETURN_COSTING", "REVISE", "CANCEL"],
  COSTED: ["DRAW_QUOTE", "REVISE", "CANCEL"],
  QUOTED: ["REVISE"],
  RETURNED: ["REVISE", "CANCEL"],
  CANCELLED: [],
  SUPERSEDED: [],
};

/** The customer's name as the customer mock has it (the request is the demo world's, so a quote can be drawn from it). */
export const mockCustomerName = (customerId: string) =>
  findMockCustomer(customerId)?.fullName ?? customerId;

/** The customer's first delivery address in the address book, as the request's snapshot. */
function deliveryOf(customerId: string) {
  const address = customerAddresses(customerId)[0];
  return {
    addressId: address?.addressId ?? "addr-mock-1",
    recipientName: address?.recipientName ?? "Kho khách",
    phone: address?.phone ?? "0900000000",
    line1: address?.line1 ?? "12 Lê Lợi",
    wardCode: address?.wardCode ?? "00001",
    countryCode: "VN",
    label: address
      ? [address.line1, address.wardName, address.provinceName].filter(Boolean).join(", ")
      : "12 Lê Lợi, Quận 1, TP.HCM",
  };
}

export function newMockPricingRequest(input: {
  customerId: string;
  customerName: string;
  source: string;
  batchCount: number;
  lines: { sku: string; cartons: number; batchCartons: number[]; unitsPerCarton?: number }[];
  revisionOf?: MockPricingRequest;
  deliveryDates?: string[];
  requestedDeliveryDate?: string | null;
  salesNote?: string | null;
}): MockPricingRequest {
  sequence += 1;
  const id = `pr-mock-${sequence}`;
  const base = input.revisionOf;
  const request: MockPricingRequest = {
    id,
    requestNumber: base?.requestNumber ?? `YCG-${String(sequence).padStart(4, "0")}`,
    revisionNo: (base?.revisionNo ?? 0) + 1,
    rootId: base?.rootId ?? id,
    revisionOfId: base?.id ?? null,
    supersededById: null,
    status: "AWAITING_ROUTE",
    source: input.source,
    customerId: input.customerId,
    customerName: input.customerName,
    customerCode: "KH-MOCK",
    batchCount: input.batchCount,
    // As the BE keeps it: the first delivery date is the requested delivery date.
    requestedDeliveryDate: input.requestedDeliveryDate ?? input.deliveryDates?.[0] ?? null,
    deliveryDates: input.deliveryDates ?? [],
    deliveryAddress: deliveryOf(input.customerId),
    salesNote: input.salesNote ?? null,
    belowMoqNote: null,
    lines: input.lines.map((line, index) => ({
      id: `${id}-line-${index + 1}`,
      lineNo: index + 1,
      sku: line.sku,
      customerSkuId: `csku-${line.sku}`,
      productName: `Ly in ${line.sku}`,
      unitsPerCarton: line.unitsPerCarton ?? 1000,
      cartons: line.cartons,
      totalUnits: line.cartons * (line.unitsPerCarton ?? 1000),
      batchCartons: line.batchCartons,
    })),
    batches: Array.from({ length: input.batchCount }, (_, at) => {
      const cartons = input.lines.reduce((sum, line) => sum + (line.batchCartons[at] ?? 0), 0);
      return {
        batchNo: at + 1,
        cartons,
        volumeM3: Math.round(cartons * 0.131 * 1000) / 1000,
        weightKg: cartons * 9.5,
      };
    }),
    feasibility: null,
    confirmedBy: user("USER-SALE-01", "Sale demo"),
    confirmedAt: iso(),
    routeDueAt: iso(DAY),
    costDueAt: null,
    overdue: false,
    costed: null,
    returned: null,
    cancelled: null,
    quote: null,
    version: 0,
  };
  requests = [request, ...requests];
  return request;
}

const day = (offsetDays: number) => iso(offsetDays * DAY).slice(0, 10);

/** One demo request of the demo customer (its SKUs, so a quote can be drawn), oldest first in the list. */
function seedRequest(salesNote: string | null = null): MockPricingRequest {
  return newMockPricingRequest({
    customerId: WF02_DEMO_CUSTOMER_ID,
    customerName: mockCustomerName(WF02_DEMO_CUSTOMER_ID),
    source: "QUOTE_REQUEST",
    batchCount: 2,
    deliveryDates: [day(20), day(40)],
    salesNote,
    lines: [{ sku: XANH_SKU, cartons: 40, batchCartons: [20, 20] }],
  });
}

/** The coordinator's confirmation as the route writes it (§3.1): AWAITING_ROUTE → AWAITING_COST. */
export function confirmMockPricingRequest(request: MockPricingRequest, note: string | null) {
  Object.assign(request, {
    status: "AWAITING_COST",
    feasibility: { confirmedAt: iso(), confirmedBy: user("USER-PC-01", "Điều phối demo"), note },
    costDueAt: iso(DAY),
    version: request.version + 1,
  });
}

/**
 * The seed: one request per step. The first (newest) waits for the coordinator, one was returned to Sales; the hook set by
 * `onMockPricingSeed` walks the others to AWAITING_COST, COSTED and QUOTED through the routes' own code.
 */
export function seedMockPricingRequests() {
  requests = [];
  sequence = 0;
  const quoted = seedRequest();
  const costed = seedRequest();
  const awaitingCost = seedRequest();
  const returned = seedRequest();
  Object.assign(returned, {
    status: "RETURNED",
    returned: {
      at: iso(),
      by: user("USER-PC-01", "Điều phối demo"),
      from: "ROUTING",
      reason: "Đợt 1 sớm quá, xin dời 1 tuần",
    },
    version: 1,
  });
  seedRequest("Khách cần gấp đợt 1");
  afterSeed?.({ awaitingCost, costed, quoted });
}

/** Sets the walk of the seeded requests (`mock-routes-pricing-requests.ts`) and seeds again with it. */
export function onMockPricingSeed(
  walk: (seeded: Record<"awaitingCost" | "costed" | "quoted", MockPricingRequest>) => void,
) {
  afterSeed = walk;
  seedMockPricingRequests();
}
seedMockPricingRequests();

export const mockPricingRequests = () => requests;

/** The view a caller reads: `actions` from the status, `revisions` from the chain, each line's plate work as of now. */
export function viewOf(request: MockPricingRequest) {
  const revisions = requests
    .filter((item) => item.rootId === request.rootId)
    .map((item) => ({
      id: item.id,
      revisionNo: item.revisionNo,
      status: item.status,
      confirmedAt: item.confirmedAt,
    }))
    .sort((a, b) => a.revisionNo - b.revisionNo);
  return {
    ...request,
    lines: request.lines.map((line) => ({ ...line, plates: mockPlateWork(line.sku) })),
    revisions,
    actions: ACTIONS_BY_STATUS[request.status] ?? [],
  };
}

export function rowOf(request: MockPricingRequest) {
  return {
    ...request,
    lineCount: request.lines.length,
    totalCartons: request.lines.reduce((sum, line) => sum + line.cartons, 0),
    deliveryLabel: (request.deliveryAddress as { label: string }).label,
    dueAt: request.status === "AWAITING_ROUTE" ? request.routeDueAt : request.costDueAt,
    costValidUntil: (request.costed as { validUntil?: string } | null)?.validUntil ?? null,
    costsReused: false,
    quoteId: request.quote?.id ?? null,
    quoteNumber: request.quote?.quoteNumber ?? null,
    quoteStatus: request.quote?.status ?? null,
  };
}

/** The accountant's step (cost-sheet lane): every line costed, valid 30 days. */
export function costMockPricingRequest(id: string) {
  const request = requests.find((item) => item.id === id);
  if (!request || request.status !== "AWAITING_COST") return false;
  Object.assign(request, {
    status: "COSTED",
    costed: {
      at: iso(),
      by: user("USER-ACC-01", "Kế toán demo"),
      validUntil: iso(30 * DAY).slice(0, 10),
    },
    version: request.version + 1,
  });
  return true;
}

export const mockIso = iso;
export const mockUser = user;

/**
 * 400 PRICING_REQUEST_BATCHES_INVALID as the BE names it (`PricingRequest.requireDates`): the dates go up, at most one per
 * batch, the first the requested delivery date; the field is `deliveryDates`. Null when they hold.
 */
export function mockBatchDatesRefusal(body: {
  batchCount: number;
  requestedDeliveryDate?: string | null;
  deliveryDates?: string[];
}) {
  const dates = body.deliveryDates ?? [];
  if (dates.length === 0) return null;
  const message =
    dates.length > body.batchCount
      ? "At most one delivery date per batch"
      : dates.some((day, at) => at > 0 && day <= dates[at - 1]!)
        ? "The delivery dates go up, each once"
        : dates[0] !== body.requestedDeliveryDate
          ? "The first delivery date is the requested delivery date"
          : null;
  return message ? { field: "deliveryDates", message } : null;
}
