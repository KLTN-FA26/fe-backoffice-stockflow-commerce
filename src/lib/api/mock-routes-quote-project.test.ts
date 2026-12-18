/**
 * Mock of project-bound quotes and Sales' withdrawal (flow audit 2026-12-03 §2, §3, §3.3), driven through axios and the
 * screens' api layer so the zod schemas parse what the mock returns.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { listProjectQuoteRequests } from "@/features/design-quote-request/api";
import { listQuotes, sendQuote, updateQuote, withdrawQuote } from "@/features/quote/api";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { activateMockAdapter } from "./mock-adapter";
import { resetMockCosts } from "./mock-cost-store";
import { MOCK_PROJECT_XANH } from "./mock-quote-project";
import { TSM_SKU, WF02_TSM_CUSTOMER_ID, XANH_SKU } from "./mock-quote-seed";
import { resetQuoteMockStore } from "./mock-quote-store";
import { drawMockDraft, editValues } from "./mock-quote-test-drafts";
import {
  MOCK_REQUEST_XANH_BRANCH,
  MOCK_REQUEST_XANH_MAIN,
} from "./mock-routes-project-quote-requests";

import type { Quote } from "@/features/quote/types";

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

/** Plate fee 1.500.000 saved, then sent (the draft keeps its suggested price). */
async function priceAndSend(quote: Quote) {
  const priced = await updateQuote({
    id: quote.id,
    version: quote.version,
    values: editValues(quote, { plateFees: [{ sku: XANH_SKU, amount: "1500000" }] }),
  });
  return sendQuote({ id: priced.id, version: priced.version });
}

const sentQuote = async () => priceAndSend(await drawMockDraft());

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
  resetMockCosts();
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("báo giá theo dự án thiết kế (dự án là của yêu cầu giá)", () => {
  it("nháp rút ra mang dự án; danh sách lọc projectId / legacy=true; dòng mang dự án", async () => {
    const quote = await drawMockDraft();
    expect(quote).toMatchObject({
      projectId: MOCK_PROJECT_XANH,
      projectName: "Ly logo xanh 2026",
      noProject: false,
    });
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
    const again = await priceAndSend(draft);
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
    const draft = await drawMockDraft();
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
