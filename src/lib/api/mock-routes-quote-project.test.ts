/**
 * Mock of project-bound quotes and Sales' withdrawal (flow audit 2026-12-03 §2, §3, §3.3), driven through axios and the
 * screens' api layer so the zod schemas parse what the mock returns.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { listProjectQuoteRequests } from "@/features/design-quote-request/api";
import {
  createQuote,
  listQuotes,
  sendQuote,
  updateQuote,
  withdrawQuote,
} from "@/features/quote/api";
import { estimateShippingBudget } from "@/features/quote/shipping-estimate-api";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { activateMockAdapter } from "./mock-adapter";
import { resetCustomerPriceMockStore } from "./mock-customer-price-store";
import { customerAddresses } from "./mock-quote-address-book";
import { MOCK_PROJECT_TET, MOCK_PROJECT_TSM, MOCK_PROJECT_XANH } from "./mock-quote-project";
import {
  TSM_SKU,
  WF02_DEMO_CUSTOMER_ID,
  WF02_TSM_CUSTOMER_ID,
  XANH_SKU,
  addDays,
  vnDay,
} from "./mock-quote-seed";
import { mockQuotes, resetQuoteMockStore } from "./mock-quote-store";
import {
  MOCK_REQUEST_XANH_BRANCH,
  MOCK_REQUEST_XANH_MAIN,
} from "./mock-routes-project-quote-requests";
import { MOCK_WAREHOUSE_ID } from "./mock-routes-goods-receipts-store";

import type { QuoteFormOutput } from "@/features/quote/types";

const originalAdapter = api.defaults.adapter;

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("Expected request to fail");
}

const READY = {
  deliveryAddressId: customerAddresses(WF02_DEMO_CUSTOMER_ID)[0]?.addressId ?? "",
  originWarehouseId: MOCK_WAREHOUSE_ID,
};

function form(over: Partial<QuoteFormOutput> = {}): QuoteFormOutput {
  return {
    customerId: WF02_DEMO_CUSTOMER_ID,
    projectId: MOCK_PROJECT_XANH,
    projectOptional: false,
    validUntil: addDays(vnDay(), 10),
    requestedDeliveryDate: "",
    terms: "",
    lines: [
      {
        sku: XANH_SKU,
        cartons: "60",
        cartonPrice: "",
        tiers: [],
        batchCartons: [],
        shippingSurchargePerCarton: "0",
      },
    ],
    plateFees: [{ sku: XANH_SKU, amount: "1500000" }],
    plannedDeliveryBatches: "1",
    ...READY,
    ...over,
  };
}

const create = (over: Partial<QuoteFormOutput> = {}) =>
  createQuote({ requestId: crypto.randomUUID(), values: form(over) });

async function sentQuote() {
  const draft = await create();
  await estimateShippingBudget({
    quoteId: draft.id,
    ...READY,
    plannedDeliveryBatches: 1,
    lines: [{ sku: XANH_SKU, cartons: 60, batchCartons: [60] }],
  });
  return sendQuote({ id: draft.id, version: draft.version });
}

beforeAll(async () => {
  // No random mock-server failure (`mock-adapter`) in these runs.
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-19T03:00:00Z"));
  activateMockAdapter();
  await api.get("/quotes", { params: { page: 0, size: 1 } });
}, 30_000);
beforeEach(() => {
  resetQuoteMockStore();
  resetCustomerPriceMockStore();
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("POST/PUT /quotes — dự án thiết kế", () => {
  it("lập có dự án → báo giá mang dự án; thiếu dự án → 400 QUOTE_PROJECT_REQUIRED ở ô projectId", async () => {
    const quote = await create();
    expect(quote).toMatchObject({
      projectId: MOCK_PROJECT_XANH,
      projectName: "Ly logo xanh 2026",
      noProject: false,
    });
    const error = await errorOf(create({ projectId: "" }));
    expect(error).toMatchObject({ status: 400, code: "QUOTE_PROJECT_REQUIRED" });
    expect(error.fieldErrors?.projectId).toBeTruthy();
  });

  it("dự án của khách khác → 404; SKU ngoài dự án → 409 QUOTE_LINE_OUTSIDE_PROJECT kèm skus và projectId", async () => {
    expect(await errorOf(create({ projectId: MOCK_PROJECT_TSM }))).toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
    const outside = await errorOf(create({ projectId: MOCK_PROJECT_TET }));
    expect(outside).toMatchObject({ status: 409, code: "QUOTE_LINE_OUTSIDE_PROJECT" });
    expect(outside.details).toEqual({ skus: [XANH_SKU], projectId: MOCK_PROJECT_TET });
  });

  it("dự án cố định: đổi → 409 QUOTE_PROJECT_FIXED; nháp cũ gắn được một lần", async () => {
    const quote = await create();
    const fixed = await errorOf(
      updateQuote({
        id: quote.id,
        version: quote.version,
        values: form({ projectId: MOCK_PROJECT_TET }),
      }),
    );
    expect(fixed).toMatchObject({ status: 409, code: "QUOTE_PROJECT_FIXED" });
    const stored = mockQuotes().find((q) => q.id === quote.id);
    if (stored) stored.projectId = null;
    const bound = await updateQuote({
      id: quote.id,
      version: quote.version,
      values: form(),
    });
    expect(bound).toMatchObject({ projectId: MOCK_PROJECT_XANH, noProject: false });
  });

  it("danh sách lọc projectId / legacy=true; dòng mang dự án", async () => {
    const quote = await create();
    const byProject = await listQuotes({ page: 0, size: 20, projectId: MOCK_PROJECT_XANH });
    expect(byProject.items.map((row) => row.id)).toEqual([quote.id]);
    expect(byProject.items[0]).toMatchObject({ projectName: "Ly logo xanh 2026" });
    const legacy = await listQuotes({ page: 0, size: 20, legacy: true });
    expect(legacy.items.length).toBeGreaterThan(0);
    expect(legacy.items.every((row) => row.projectId === null)).toBe(true);
  });
});

describe("POST /quotes/{id}/withdrawal", () => {
  it("đã gửi → nháp bản mới, lý do Sale ghi; gửi lại thì hết 'đang sửa'", async () => {
    const sent = await sentQuote();
    expect(sent.status).toBe("SENT");
    const draft = await withdrawQuote({ id: sent.id, version: sent.version, reason: " Sai giá " });
    expect(draft).toMatchObject({
      status: "DRAFT",
      revision: 2,
      revising: true,
      revisionCause: "SALES_WITHDRAWN",
      revisionNote: "Sai giá",
    });
    await estimateShippingBudget({
      quoteId: draft.id,
      ...READY,
      plannedDeliveryBatches: 1,
      lines: [{ sku: XANH_SKU, cartons: 60, batchCartons: [60] }],
    });
    const again = await sendQuote({ id: draft.id, version: draft.version });
    expect(again).toMatchObject({ status: "SENT", revising: false, revisionCause: null });
  });

  it("thiếu lý do → 400; nháp → 409 INVALID_QUOTE_TRANSITION; version cũ → 409 OPTIMISTIC_LOCK", async () => {
    const sent = await sentQuote();
    expect(
      await errorOf(withdrawQuote({ id: sent.id, version: sent.version, reason: " " })),
    ).toMatchObject({ status: 400 });
    expect(
      await errorOf(withdrawQuote({ id: sent.id, version: sent.version - 1, reason: "x" })),
    ).toMatchObject({ status: 409, code: "OPTIMISTIC_LOCK" });
    const draft = await create();
    expect(
      await errorOf(withdrawQuote({ id: draft.id, version: draft.version, reason: "x" })),
    ).toMatchObject({ status: 409, code: "INVALID_QUOTE_TRANSITION" });
  });

  it("hết hạn → 409 QUOTE_EXPIRED", async () => {
    const sent = await sentQuote();
    vi.setSystemTime(new Date("2026-12-31T03:00:00Z"));
    try {
      expect(
        await errorOf(withdrawQuote({ id: sent.id, version: sent.version, reason: "x" })),
      ).toMatchObject({ status: 409, code: "QUOTE_EXPIRED" });
    } finally {
      vi.setSystemTime(new Date("2026-11-19T03:00:00Z"));
    }
  });
});

describe("GET /design-project-quote-requests", () => {
  it("mỗi (dự án, địa chỉ) một yêu cầu; lọc projectId / customerId; nhãn địa chỉ và alreadyOn parse được", async () => {
    const xanh = await listProjectQuoteRequests({
      page: 0,
      size: 20,
      projectId: MOCK_PROJECT_XANH,
    });
    expect(xanh.items.map((row) => row.id).sort()).toEqual(
      [MOCK_REQUEST_XANH_MAIN, MOCK_REQUEST_XANH_BRANCH].sort(),
    );
    const labels = new Set(xanh.items.map((row) => row.deliveryAddressLabel));
    expect(labels.size).toBe(2);
    const main = xanh.items.find((row) => row.id === MOCK_REQUEST_XANH_MAIN);
    expect(main?.lines[0]?.alreadyOn).toEqual([
      expect.objectContaining({ where: "SIGNED_CONTRACT", cartons: 60 }),
    ]);
    const tsm = await listProjectQuoteRequests({
      page: 0,
      size: 20,
      customerId: WF02_TSM_CUSTOMER_ID,
    });
    expect(tsm.items).toHaveLength(1);
    expect(tsm.items[0]).toMatchObject({ deliveryAddressLabel: null });
    expect(tsm.items[0]?.lines[0]?.customerSku).toBe(TSM_SKU);
    expect((await listProjectQuoteRequests({ page: 0, size: 20, ready: false })).items).toEqual([]);
  });
});
