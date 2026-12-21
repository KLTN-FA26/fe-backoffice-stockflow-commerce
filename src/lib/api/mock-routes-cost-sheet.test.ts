import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { costComparisonDtoSchema } from "@/features/cost-sheet/comparison-schemas";
import { costingFactsSchema, pricingCostsSchema } from "@/features/cost-sheet/pricing-schemas";
import {
  copyCandidateDtoSchema,
  costSheetDtoSchema,
  costSheetPageDtoSchema,
  expiringSheetDtoSchema,
} from "@/features/cost-sheet/schemas";
import { useAuthStore } from "@/lib/auth/auth-store";

import { resolveMockRoute } from "./mock-adapter";
import { MOCK_COSTING_REQUEST_ID, resetMockCosting } from "./mock-cost-pricing";
import { mockBandAt, resetMockCosts, XANH_REVISION_SKU } from "./mock-cost-store";
import { TSM_SKU, XANH_SKU } from "./mock-quote-seed";
import { registerCostSheetMockRoutes } from "./mock-routes-cost-sheet";

import type { AxiosRequestConfig } from "axios";

const ACCOUNTANT = "USER-ACC-01";
const SALES_MANAGER = "USER-SM-01";
const SALES = "USER-SALE-01";

function actAs(userId: string) {
  useAuthStore.setState({
    user: {
      userId,
      fullName: userId,
      email: "t@t.vn",
      roles: [],
      username: "t",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
  });
}

beforeAll(() => registerCostSheetMockRoutes());
beforeEach(() => {
  resetMockCosts();
  resetMockCosting();
  actAs(ACCOUNTANT);
});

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

const sheetsInForce = async () =>
  costSheetPageDtoSchema.parse((await call("GET", "/cost-sheets")).data).items;
const sheetOf = async (sku: string) => (await sheetsInForce()).find((s) => s.sku === sku)!;

describe("mock cost sheets — the BE's shapes, one store with the price check", () => {
  it("list, detail and expiring parse through the feature's schemas", async () => {
    const items = await sheetsInForce();
    expect(items.map((s) => s.sku).sort()).toEqual(
      [XANH_REVISION_SKU.sku, TSM_SKU, XANH_SKU].sort(),
    );
    const detail = costSheetDtoSchema.parse(
      (await call("GET", `/cost-sheets/${items[0]?.id}`)).data,
    );
    expect(detail.breaks[0]?.band.floorUnitPrice).toBeGreaterThan(detail.breaks[0]?.unitCost ?? 0);
    const expiring = z
      .array(expiringSheetDtoSchema)
      .parse((await call("GET", "/cost-sheets/expiring?withinDays=30")).data);
    expect(expiring.map((s) => s.sku)).toEqual([XANH_REVISION_SKU.sku]);
    expect((await call("GET", "/cost-sheets?state=SUPERSEDED")).data).toMatchObject({ items: [] });
  });

  it("costs entered on a request save one-break sheets that move the price check", async () => {
    const base = `/pricing-requests/${MOCK_COSTING_REQUEST_ID}`;
    const facts = costingFactsSchema.parse((await call("GET", `${base}/costing-facts`)).data);
    expect(facts.status).toBe("AWAITING_COST");
    expect(facts.copyText).toContain(facts.requestNumber);
    const lines = facts.lines.map((l) => ({ lineId: l.lineId, unitCost: 1000 }));
    expect(mockBandAt(XANH_SKU, 10)).toMatchObject({ missing: "BELOW_LOWEST_BREAK" });
    const stale = await call("POST", `${base}/costs`, { version: facts.version - 1, lines });
    expect(stale.status).toBe(409);
    const partial = await call("POST", `${base}/costs`, {
      version: facts.version,
      lines: lines.slice(1),
    });
    expect(partial.data).toMatchObject({ errorCode: "PRICING_COSTS_INCOMPLETE" });
    const saved = await call("POST", `${base}/costs`, { version: facts.version, lines });
    const costs = pricingCostsSchema.parse(saved.data);
    expect(costs.status).toBe("COSTED");
    expect(costs.lines.every((l) => l.unitCost === 1000)).toBe(true);
    expect(mockBandAt(XANH_SKU, 10).band).toMatchObject({ unitCost: 1000, floor: 1100 });
    const sheet = costSheetDtoSchema.parse(
      (await call("GET", `/cost-sheets/${costs.lines[0]?.costSheetId}`)).data,
    );
    expect(sheet.breaks).toHaveLength(1);
    expect(sheet.pricingRequestNumber).toBe(facts.requestNumber);
    pricingCostsSchema.parse((await call("GET", `${base}/costs`)).data);
    const again = await call("POST", `${base}/costs`, { version: costs.version, lines });
    expect(again.data).toMatchObject({ errorCode: "PRICING_REQUEST_STATE_INVALID" });
  });

  it("'Trả lại Sale' needs a reason and closes the costing", async () => {
    const base = "/pricing-requests/any-request";
    const { version } = costingFactsSchema.parse((await call("GET", `${base}/costing-facts`)).data);
    expect((await call("POST", `${base}/cost-return`, { version, reason: " " })).status).toBe(400);
    const back = await call("POST", `${base}/cost-return`, { version, reason: "Thiếu file in" });
    expect(back.data).toMatchObject({ status: "RETURNED" });
    expect((await call("GET", `${base}/costing-facts`)).data).toMatchObject({ status: "RETURNED" });
  });

  it("the SKU's own band moves the price check's floor too", async () => {
    actAs(SALES_MANAGER);
    const tsm = await sheetOf(TSM_SKU);
    await call("PUT", `/cost-sheets/${tsm.id}/margin-override`, {
      minMarkupPercent: 20,
      targetMarkupPercent: 40,
      reason: "VIP",
    });
    expect(mockBandAt(TSM_SKU, 20).band).toMatchObject({ floor: 1200, suggested: 1400 });
  });

  it("the revision SKU has a comparison; its own latest sheet is the copy candidate", async () => {
    const sheet = await sheetOf(XANH_REVISION_SKU.sku);
    const comparison = costComparisonDtoSchema.parse(
      (await call("GET", `/cost-sheets/${sheet.id}/comparison`)).data,
    );
    expect(comparison.parent?.sku).toBe(XANH_SKU);
    expect(comparison.parentLastCostSheet?.breaks.length).toBeGreaterThan(0);
    const candidates = z
      .array(copyCandidateDtoSchema)
      .parse(
        (await call("GET", `/customer-skus/${XANH_REVISION_SKU.sku}/cost-copy-candidates`)).data,
      );
    expect(candidates.map((c) => c.sku)).toEqual([XANH_REVISION_SKU.sku]);
  });

  it("extension of a replaced sheet answers 409 COST_SHEET_SUPERSEDED with the sheet in force", async () => {
    const current = await sheetOf(TSM_SKU);
    await call("POST", `/cost-sheets/${current.id}/extension`, { version: current.version });
    const again = await call("POST", `/cost-sheets/${current.id}/extension`, {
      version: current.version,
    });
    expect(again.status).toBe(409);
    expect(again.data).toMatchObject({
      errorCode: "COST_SHEET_SUPERSEDED",
      details: { activeSheetId: expect.any(String) },
    });
  });

  it("a band needs a reason; removing it reads `note`", async () => {
    actAs(SALES_MANAGER);
    const id = (await sheetOf(TSM_SKU)).id;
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

  it("each route asks the BE's code: Sales read no cost, the Accountant sets no band", async () => {
    actAs(SALES);
    expect((await call("GET", "/cost-sheets")).status).toBe(403);
    expect(resolveMockRoute("GET", "/cost-requests")).toBeNull();
    expect(
      (await call("POST", `/pricing-requests/${MOCK_COSTING_REQUEST_ID}/costs`, {})).status,
    ).toBe(403);
    actAs(ACCOUNTANT);
    const id = (await sheetOf(TSM_SKU)).id;
    const put = await call("PUT", `/cost-sheets/${id}/margin-override`, {
      minMarkupPercent: 10,
      targetMarkupPercent: 20,
      reason: "x",
    });
    expect(put.status).toBe(403);
  });
});
