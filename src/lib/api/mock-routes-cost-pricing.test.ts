import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { AxiosRequestConfig } from "axios";
import { z } from "zod";

import {
  costRequestPageDtoSchema,
  quoteRequestEntryDtoSchema,
} from "@/features/cost-sheet/request-schemas";
import {
  costSheetDtoSchema,
  costSheetPageDtoSchema,
  expiringSheetDtoSchema,
} from "@/features/cost-sheet/schemas";

import { resolveMockRoute } from "./mock-adapter";
import { resetCostPricingMock } from "./mock-cost-pricing-store";
import { MOCK_REQUEST_XANH_MAIN } from "./mock-routes-project-quote-requests";
import { registerCostPricingMockRoutes } from "./mock-routes-cost-pricing";
import { TSM_SKU, XANH_SKU } from "./mock-quote-seed";

beforeAll(() => registerCostPricingMockRoutes());
beforeEach(() => resetCostPricingMock());

async function call(method: string, url: string, payload?: unknown) {
  const match = resolveMockRoute(method, url);
  if (!match) throw new Error(`no mock route for ${method} ${url}`);
  const config = {
    url,
    data: payload === undefined ? undefined : JSON.stringify(payload),
    _mockParams: match.params,
  } as AxiosRequestConfig;
  const response = await match.handler(config);
  return { status: response.status, data: response.data };
}

describe("mock giá vốn — the BE's shapes", () => {
  it("list, detail and expiring parse through the feature's schemas", async () => {
    const page = costSheetPageDtoSchema.parse((await call("GET", "/cost-sheets")).data);
    expect(page.items.map((s) => s.sku)).toEqual([TSM_SKU]);
    const detail = costSheetDtoSchema.parse(
      (await call("GET", `/cost-sheets/${page.items[0]?.id}`)).data,
    );
    expect(detail.breaks[0]?.band.floorUnitPrice).toBeGreaterThan(detail.breaks[0]?.unitCost ?? 0);
    z.array(expiringSheetDtoSchema).parse(
      (await call("GET", "/cost-sheets/expiring?withinDays=30")).data,
    );
    expect((await call("GET", "/cost-sheets?state=SUPERSEDED")).data).toMatchObject({ items: [] });
  });

  it("entering the waiting SKU fulfils its request and drops it from the quote request's page", async () => {
    const before = z
      .array(quoteRequestEntryDtoSchema)
      .parse((await call("GET", `/cost-requests/by-quote-request/${MOCK_REQUEST_XANH_MAIN}`)).data);
    expect(before.map((e) => e.request.sku)).toEqual([XANH_SKU]);
    const saved = await call("POST", "/cost-sheets", {
      sku: XANH_SKU,
      breaks: [{ minCartons: 40, unitCost: 1100 }],
    });
    expect(saved.status).toBe(201);
    const queue = costRequestPageDtoSchema.parse(
      (await call("GET", "/cost-requests?status=FULFILLED")).data,
    );
    expect(queue.items.map((r) => r.sku)).toEqual([XANH_SKU]);
  });

  it("extension of a replaced sheet answers 409 COST_SHEET_SUPERSEDED with the sheet in force", async () => {
    const page = costSheetPageDtoSchema.parse((await call("GET", "/cost-sheets")).data);
    const current = page.items[0];
    await call("POST", `/cost-sheets/${current?.id}/extension`, { version: current?.version });
    const again = await call("POST", `/cost-sheets/${current?.id}/extension`, {
      version: current?.version,
    });
    expect(again.status).toBe(409);
    expect(again.data).toMatchObject({
      errorCode: "COST_SHEET_SUPERSEDED",
      details: { activeSheetId: expect.any(String) },
    });
  });

  it("a band needs a reason; removing it reads `note`", async () => {
    const page = costSheetPageDtoSchema.parse((await call("GET", "/cost-sheets")).data);
    const id = page.items[0]?.id;
    const refused = await call("PUT", `/cost-sheets/${id}/margin-override`, {
      minMarkupPercent: 10,
      targetMarkupPercent: 20,
      reason: " ",
    });
    expect(refused.data).toMatchObject({ errorCode: "MARGIN_OVERRIDE_REASON_REQUIRED" });
    const set = costSheetDtoSchema.parse(
      (
        await call("PUT", `/cost-sheets/${id}/margin-override`, {
          minMarkupPercent: 10,
          targetMarkupPercent: 20,
          reason: "VIP",
        })
      ).data,
    );
    expect(set.breaks.every((b) => b.band.layer === "SKU")).toBe(true);
    const removed = await call(
      "DELETE",
      `/cost-sheets/${id}/margin-override?version=${set.override?.version}&note=bỏ`,
    );
    expect(costSheetDtoSchema.parse(removed.data).override).toBeUndefined();
  });
});
