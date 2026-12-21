/** The mock walks one request through every state with the API functions the screens use (HOP-DONG-API §2–§3, §6.1). */

import { AxiosError } from "axios";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { resolveMockRoute } from "@/lib/api/mock-adapter";
import {
  costMockPricingRequest,
  mockPricingRequests,
  seedMockPricingRequests,
} from "@/lib/api/mock-pricing-request-store";
import { WF02_DEMO_CUSTOMER_ID, XANH_SKU } from "@/lib/api/mock-quote-seed";
import { findMockQuote } from "@/lib/api/mock-quote-store";
import { registerPricingRequestMockRoutes } from "@/lib/api/mock-routes-pricing-requests";
import {
  MOCK_REQUEST_XANH_MAIN,
  registerProjectQuoteRequestMockRoutes,
} from "@/lib/api/mock-routes-project-quote-requests";

import type { AxiosAdapter, AxiosResponse } from "axios";
import { useAuthStore } from "@/lib/auth/auth-store";

import {
  confirmFeasibility,
  createPricingRequest,
  drawQuote,
  endPricingRequestStep,
  getPricingRequest,
  getPricingRequestPrefill,
  listPricingRequests,
  revisePricingRequest,
} from "../api";
import { getDesiredBatchCount } from "../customer-wish";

vi.setConfig({ testTimeout: 30_000 });
const original = api.defaults.adapter;
const as = (userId: string) =>
  useAuthStore.setState({
    user: {
      userId,
      username: userId,
      fullName: userId,
      email: "u@example.test",
      roles: [],
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
    isAuthenticated: true,
    impersonatedRole: null,
  });

/** Only this lane's routes, without the adapter's latency and random 500 (`resolveMockRoute`). */
const adapter: AxiosAdapter = async (config) => {
  const matched = resolveMockRoute((config.method ?? "get").toUpperCase(), config.url ?? "/");
  if (!matched) throw new Error(`no mock for ${config.method} ${config.url}`);
  const result = await matched.handler(Object.assign(config, { _mockParams: matched.params }));
  const response = { ...result, statusText: "", config } as AxiosResponse;
  if (result.status >= 400) throw new AxiosError("mock", undefined, config, undefined, response);
  return response;
};

beforeAll(() => {
  registerPricingRequestMockRoutes();
  registerProjectQuoteRequestMockRoutes();
  api.defaults.adapter = adapter;
  seedMockPricingRequests();
});
afterAll(() => {
  api.defaults.adapter = original;
});

const lines = [
  { sku: XANH_SKU, designId: null, cartons: 10, batchCartons: [10], amendsOrderLineId: null },
];
const body = {
  batchCount: 1,
  requestedDeliveryDate: null,
  deliveryDates: [],
  deliveryAddressId: "addr-mock-1",
  salesNote: null,
  belowMoqNote: null,
  lines,
};

describe("mock yêu cầu xin giá", () => {
  it("Sale chốt → Điều phối xác nhận đáp ứng → Kế toán có giá → Sale lập báo giá", async () => {
    as("USER-SALE-01");
    const created = await createPricingRequest({
      ...body,
      requestId: "r1",
      source: "REORDER",
      customerId: WF02_DEMO_CUSTOMER_ID,
      sourceQuoteRequestId: null,
      requotedFromQuoteId: null,
      requotedFromOrderId: null,
      amendsOrderId: null,
    });
    expect(created.status).toBe("AWAITING_ROUTE");
    as("USER-PC-01");
    const queue = await listPricingRequests({ step: "ROUTING" });
    expect(queue.items.map((row) => row.id)).toContain(created.id);
    const confirmed = await confirmFeasibility(created.id, {
      version: created.version,
      note: "Kịp lịch",
    });
    expect(confirmed.status).toBe("AWAITING_COST");
    expect(confirmed.feasibility?.note).toBe("Kịp lịch");
    expect(confirmed.feasibility?.confirmedBy.id).toBe("USER-PC-01");
    // written once: a second confirmation is refused (409 PRICING_REQUEST_STATE_INVALID)
    await expect(
      confirmFeasibility(created.id, { version: confirmed.version, note: null }),
    ).rejects.toMatchObject({ status: 409, code: "PRICING_REQUEST_STATE_INVALID" });
    expect(costMockPricingRequest(created.id)).toBe(true);
    as("USER-SALE-01");
    const quote = await drawQuote(created.id);
    expect((await getPricingRequest(created.id)).status).toBe("QUOTED");
    expect(quote.status).toBe("DRAFT");
    // The draft is a real quote of the quote mock, drawn from the request's lines; a second press answers it again
    expect(findMockQuote(quote.id)?.lines.map((line) => [line.sku, line.cartons])).toEqual([
      [XANH_SKU, 10],
    ]);
    expect((await drawQuote(created.id)).id).toBe(quote.id);
  });

  it("dữ liệu mẫu có một yêu cầu ở mỗi bước", () => {
    seedMockPricingRequests();
    const statuses = mockPricingRequests().map((request) => request.status);
    expect(new Set(statuses)).toEqual(
      new Set(["AWAITING_ROUTE", "AWAITING_COST", "RETURNED", "COSTED", "QUOTED"]),
    );
    const quoted = mockPricingRequests().find((request) => request.status === "QUOTED");
    expect(quoted?.quote && findMockQuote(quoted.quote.id)?.status).toBe("DRAFT");
  });

  it("trả lại Sale, gửi lại bản sửa (bản cũ bị thay), huỷ", async () => {
    as("USER-SALE-01");
    const created = await createPricingRequest({
      ...body,
      requestId: "r2",
      source: "REORDER",
      customerId: WF02_DEMO_CUSTOMER_ID,
      sourceQuoteRequestId: null,
      requotedFromQuoteId: null,
      requotedFromOrderId: null,
      amendsOrderId: null,
    });
    as("USER-PC-01");
    const returned = await endPricingRequestStep(created.id, "route-return", {
      version: created.version,
      reason: "Thiếu địa chỉ",
    });
    expect(returned.status).toBe("RETURNED");
    as("USER-SALE-01");
    const next = await revisePricingRequest(created.id, {
      ...body,
      requestId: "r3",
      version: returned.version,
      revisionReason: "Sửa địa chỉ",
    });
    expect(next.revisionNo).toBe(2);
    expect((await getPricingRequest(created.id)).status).toBe("SUPERSEDED");
    const cancelled = await endPricingRequestStep(next.id, "cancellation", {
      version: next.version,
      reason: "Khách thôi",
    });
    expect(cancelled.status).toBe("CANCELLED");
  });

  it("số đợt khách muốn (§10): yêu cầu của khách trả desiredBatchCount, prefill lấy nó làm số đợt", async () => {
    as("USER-SALE-01");
    const draft = await getPricingRequestPrefill({ quoteRequestId: MOCK_REQUEST_XANH_MAIN });
    expect(draft.batchCount).toBe(2);
    expect(
      await getDesiredBatchCount(MOCK_REQUEST_XANH_MAIN, draft.customerId, draft.projectId),
    ).toBe(2);
    expect(await getDesiredBatchCount("missing", draft.customerId, null)).toBeNull();
  });
});
