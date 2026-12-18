/** The mock walks one request through every state with the API functions the screens use (HOP-DONG-API §2–§5). */

import { AxiosError } from "axios";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { resolveMockRoute } from "@/lib/api/mock-adapter";
import {
  costMockPricingRequest,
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
  createPricingRequest,
  drawQuote,
  endPricingRequestStep,
  getPricingRequest,
  getPricingRequestPrefill,
  getRoutingView,
  listPricingRequests,
  lockRoute,
  revisePricingRequest,
} from "../api";
import { getDesiredBatchCount } from "../customer-wish";
import { askRouteChange, costRouteChange, decideRouteChange } from "../route-change-api";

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
  it("Sale chốt → Điều phối khoá → Kế toán có giá → Sale lập báo giá → đổi phương án", async () => {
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
    const view = await getRoutingView(created.id);
    const routed = await lockRoute(created.id, {
      version: created.version,
      warehouseId: view.warehouses[0]!.id,
      productionNote: null,
      lines: view.lines.map((line) => ({
        lineId: line.lineId,
        producerId: line.producers[0]!.producer.id,
      })),
    });
    expect(routed.status).toBe("AWAITING_COST");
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
    as("USER-PC-01");
    const quoted = await getPricingRequest(created.id);
    const change = await askRouteChange(created.id, {
      version: quoted.version,
      warehouseId: null,
      lines: [{ lineId: quoted.lines[0]!.id, producerId: "producer-mock-b" }],
      reason: "Xưởng A kín lịch",
    });
    as("USER-ACC-01");
    const costed = await costRouteChange(change.id, {
      version: change.version,
      validUntil: null,
      note: null,
      lines: [{ lineId: quoted.lines[0]!.id, unitCost: 1200 }],
    });
    expect(costed.status).toBe("AWAITING_APPROVAL");
    as("USER-SM-01");
    expect(
      (await decideRouteChange(costed.id, "approval", { version: costed.version })).status,
    ).toBe("APPLIED");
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
