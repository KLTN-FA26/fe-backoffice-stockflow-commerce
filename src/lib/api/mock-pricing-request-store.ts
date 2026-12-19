/**
 * In-memory pricing requests and route changes for USE_MOCK (HOP-DONG-API §2, §3, §5). One request is seeded waiting for
 * its route; the routes walk it through every state: locked (AWAITING_COST), costed (`costMockPricingRequest`, the
 * accountant's step belongs to the cost-sheet lane), quoted, returned, cancelled, superseded by a revision.
 */

import { findMockCustomer } from "./mock-customer-store";
import { customerAddresses } from "./mock-quote-address-book";
import { WF02_DEMO_CUSTOMER_ID, XANH_SKU } from "./mock-quote-seed";

const DAY = 86_400_000;
const iso = (offsetMs = 0) => new Date(Date.now() + offsetMs).toISOString();
const user = (id: string, name: string) => ({ id, name });

export const MOCK_PRICING_WAREHOUSES = [
  {
    id: "wh-mock-hcm",
    code: "HCM",
    name: "Kho Hồ Chí Minh",
    address: "Thủ Đức, TP.HCM",
    active: true,
    capacityM3: 1200,
    occupiedM3: 640,
    incomingM3: 80,
    projectedFreeM3: 480,
    freeIfAllApprovedM3: 420,
    fitsRequest: true,
  },
  {
    id: "wh-mock-han",
    code: "HAN",
    name: "Kho Hà Nội",
    address: "Long Biên, Hà Nội",
    active: true,
    capacityM3: 300,
    occupiedM3: 290,
    incomingM3: 20,
    projectedFreeM3: -10,
    freeIfAllApprovedM3: -30,
    fitsRequest: false,
  },
];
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
  route: Record<string, unknown> | null;
  quote: { id: string; quoteNumber: string; status: string; version: number } | null;
  openRouteChange: { id: string; status: string; requestedAt: string } | null;
};
export type MockRouteChange = Record<string, unknown> & {
  id: string;
  pricingRequestId: string;
  status: string;
  version: number;
};

let requests: MockPricingRequest[] = [];
let changes: MockRouteChange[] = [];
let sequence = 0;

export const ACTIONS_BY_STATUS: Record<string, string[]> = {
  AWAITING_ROUTE: ["LOCK_ROUTE", "RETURN_ROUTING", "REVISE", "CANCEL"],
  AWAITING_COST: ["CORRECT_ROUTE", "ENTER_COSTS", "RETURN_COSTING", "REVISE", "CANCEL"],
  COSTED: ["DRAW_QUOTE", "REVISE", "CANCEL", "ASK_ROUTE_CHANGE"],
  QUOTED: ["REVISE", "ASK_ROUTE_CHANGE"],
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
    requestedDeliveryDate: null,
    deliveryDates: [],
    deliveryAddress: deliveryOf(input.customerId),
    salesNote: null,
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
    batches: Array.from({ length: input.batchCount }, (_, at) => ({
      batchNo: at + 1,
      cartons: input.lines.reduce((sum, line) => sum + (line.batchCartons[at] ?? 0), 0),
    })),
    route: null,
    routeHistory: [],
    confirmedBy: user("USER-SALE-01", "Sale demo"),
    confirmedAt: iso(),
    routeDueAt: iso(DAY),
    costDueAt: null,
    overdue: false,
    costed: null,
    returned: null,
    cancelled: null,
    quote: null,
    openRouteChange: null,
    version: 0,
  };
  requests = [request, ...requests];
  return request;
}

export function seedMockPricingRequests() {
  requests = [];
  changes = [];
  sequence = 0;
  newMockPricingRequest({
    customerId: WF02_DEMO_CUSTOMER_ID,
    customerName: mockCustomerName(WF02_DEMO_CUSTOMER_ID),
    source: "QUOTE_REQUEST",
    batchCount: 2,
    lines: [{ sku: XANH_SKU, cartons: 40, batchCartons: [20, 20] }],
  });
}
seedMockPricingRequests();

export const mockPricingRequests = () => requests;
export const mockRouteChanges = () => changes;
export const addMockRouteChange = (change: MockRouteChange) => {
  changes = [change, ...changes];
};

/** The view a caller reads: `actions` from the status, `revisions` from the chain. */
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
  return { ...request, revisions, actions: ACTIONS_BY_STATUS[request.status] ?? [] };
}

export function rowOf(request: MockPricingRequest) {
  return {
    ...request,
    lineCount: request.lines.length,
    totalCartons: request.lines.reduce((sum, line) => sum + line.cartons, 0),
    deliveryLabel: (request.deliveryAddress as { label: string }).label,
    warehouse: (request.route?.warehouse as Record<string, unknown> | undefined) ?? null,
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
