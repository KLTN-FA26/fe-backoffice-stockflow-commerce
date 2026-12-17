/**
 * Mock store — giá vốn và hàng chờ giá vốn (BE `CostSheetService`, `CostRequestService`) trên hai SKU riêng của seed WF-02
 * (`mock-quote-seed.ts`): `LY-GIAY-DEMO-12OZ-TSM` có bảng đang dùng (và bảng trước, có khung riêng, đã bị thay);
 * `LY-GIAY-DEMO-12OZ-XANH` chưa có giá, một yêu cầu mở từ yêu cầu báo giá `MOCK_REQUEST_XANH_MAIN`. Khung giá tính như
 * `PriceBand`: sàn = giá vốn × (1 + cộng tối thiểu) làm tròn lên đồng, đề xuất × (1 + cộng đề xuất) làm tròn lên bước.
 * ASSUMPTION (mock): chính sách mặc định 15 % / 30 %, bước 10 ₫, hiệu lực 90 ngày, hạn yêu cầu 1 ngày sau khi mở.
 */

import { MOCK_REQUEST_XANH_MAIN } from "./mock-routes-project-quote-requests";
import {
  addDays,
  TSM_SKU,
  vnDay,
  vnInstantDaysAgo,
  WF02_SKUS,
  wf02Customer,
  XANH_SKU,
} from "./mock-quote-seed";

export interface MockBreak {
  minCartons: number;
  unitCost: number;
}
export interface MockBand {
  id: string;
  min: number;
  target: number;
  breaks: { minCartons: number; min: number; target: number }[];
  reason: string;
  setAt: string;
  keptFromOverrideId: string | null;
  version: number;
}
export interface MockSheet {
  id: string;
  sku: string;
  status: "ACTIVE" | "SUPERSEDED";
  origin: "ENTERED" | "EXTENDED" | "COPIED_FROM_PARENT";
  sourceSheetId: string | null;
  validFrom: string;
  validUntil: string;
  breaks: MockBreak[];
  band: MockBand | null;
  enteredAt: string;
  note: string | null;
  version: number;
}
export interface MockRequest {
  id: string;
  sku: string;
  cartons: number[];
  sources: {
    id: string;
    kind: string;
    quoteRequestId: string | null;
    quoteId: string | null;
    cartons: number[];
    requestedAt: string;
    requestedByName: string | null;
  }[];
  openedAt: string;
  status: "OPEN" | "FULFILLED" | "CANCELLED";
  cancelKind: string | null;
  cancelReason: string | null;
  fulfilledAt: string | null;
  cancelledAt: string | null;
  version: number;
}

export const MOCK_POLICY = { min: 15, target: 30, step: 10, validityDays: 90, noticeDays: 30 };

const TSM_OLD = "a7100000-0000-4000-8000-000000000001";
const TSM_NOW = "a7100000-0000-4000-8000-000000000002";

const seedSheets = (): MockSheet[] => [
  {
    id: TSM_OLD,
    sku: TSM_SKU,
    status: "SUPERSEDED",
    origin: "ENTERED",
    sourceSheetId: null,
    validFrom: addDays(vnDay(), -120),
    validUntil: addDays(vnDay(), -30),
    breaks: [
      { minCartons: 20, unitCost: 900 },
      { minCartons: 50, unitCost: 850 },
    ],
    band: {
      id: "a7200000-0000-4000-8000-000000000001",
      min: 20,
      target: 35,
      breaks: [],
      reason: "Khách lâu năm, giữ biên cao",
      setAt: vnInstantDaysAgo(100, "10:00"),
      keptFromOverrideId: null,
      version: 0,
    },
    enteredAt: vnInstantDaysAgo(120, "09:00"),
    note: null,
    version: 1,
  },
  {
    id: TSM_NOW,
    sku: TSM_SKU,
    status: "ACTIVE",
    origin: "ENTERED",
    sourceSheetId: null,
    validFrom: addDays(vnDay(), -30),
    validUntil: addDays(vnDay(), 20),
    breaks: [
      { minCartons: 20, unitCost: 950 },
      { minCartons: 50, unitCost: 900 },
      { minCartons: 100, unitCost: 860 },
    ],
    band: null,
    enteredAt: vnInstantDaysAgo(30, "09:00"),
    note: "Giá giấy tháng này",
    version: 0,
  },
];

const seedRequests = (): MockRequest[] => [
  {
    id: "a7300000-0000-4000-8000-000000000001",
    sku: XANH_SKU,
    cartons: [40],
    sources: [
      {
        id: "a7400000-0000-4000-8000-000000000001",
        kind: "QUOTE_REQUEST",
        quoteRequestId: MOCK_REQUEST_XANH_MAIN,
        quoteId: null,
        cartons: [40],
        requestedAt: vnInstantDaysAgo(1, "09:30"),
        requestedByName: null,
      },
    ],
    openedAt: vnInstantDaysAgo(1, "09:30"),
    status: "OPEN",
    cancelKind: null,
    cancelReason: null,
    fulfilledAt: null,
    cancelledAt: null,
    version: 0,
  },
];

export const costStore = { sheets: seedSheets(), requests: seedRequests() };

/** Test hook. */
export function resetCostPricingMock() {
  costStore.sheets = seedSheets();
  costStore.requests = seedRequests();
}

export const skuFacts = (sku: string) => {
  const found = WF02_SKUS.find((s) => s.sku === sku.trim().toUpperCase());
  if (!found) return null;
  return {
    customerSkuId: found.id,
    customerId: found.ownerCustomerId,
    customerName: wf02Customer(found.ownerCustomerId)?.buyer.name ?? null,
  };
};

/** ASSUMPTION (mock): the name the identity mock would give the Accountant who saved a sheet. */
export const ACCOUNTANT_NAME = "Kế toán demo";
