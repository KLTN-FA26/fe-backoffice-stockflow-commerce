import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import {
  costComparisonDtoSchema,
  costRequestPageDtoSchema,
  quoteRequestEntryDtoSchema,
} from "@/features/cost-sheet/request-schemas";
import {
  copyCandidateDtoSchema,
  costSheetDtoSchema,
  costSheetPageDtoSchema,
  expiringSheetDtoSchema,
} from "@/features/cost-sheet/schemas";
import { useAuthStore } from "@/lib/auth/auth-store";

import { resolveMockRoute } from "./mock-adapter";
import { resetMockCostRequests } from "./mock-cost-requests";
import { mockBandAt, resetMockCosts, XANH_REVISION_SKU } from "./mock-cost-store";
import { TSM_SKU, XANH_SKU } from "./mock-quote-seed";
import { registerCostSheetMockRoutes } from "./mock-routes-cost-sheet";
import { MOCK_REQUEST_XANH_MAIN } from "./mock-routes-project-quote-requests";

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
  resetMockCostRequests();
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

  it("a sheet saved here moves what the price check answers", async () => {
    expect(mockBandAt(XANH_SKU, 10)).toMatchObject({ missing: "BELOW_LOWEST_BREAK" });
    const saved = await call("POST", "/cost-sheets", {
      sku: XANH_SKU,
      breaks: [
        { minCartons: 10, unitCost: 1000 },
        { minCartons: 50, unitCost: 900 },
      ],
    });
    expect(saved.status).toBe(201);
    expect(mockBandAt(XANH_SKU, 10).band).toMatchObject({
      unitCost: 1000,
      floor: 1100,
      suggested: 1300,
    });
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

  it("the quote request's page keeps a SKU once saved, FULFILLED, with its new sheet", async () => {
    const url = `/cost-requests/by-quote-request/${MOCK_REQUEST_XANH_MAIN}`;
    const before = z.array(quoteRequestEntryDtoSchema).parse((await call("GET", url)).data);
    expect(before.map((e) => [e.request.sku, e.request.status, e.request.missingCartons])).toEqual([
      [XANH_SKU, "OPEN", [10]],
    ]);
    await call("POST", "/cost-sheets", {
      sku: XANH_SKU,
      breaks: [{ minCartons: 10, unitCost: 1100 }],
    });
    const after = z.array(quoteRequestEntryDtoSchema).parse((await call("GET", url)).data);
    expect(after[0]?.request.status).toBe("FULFILLED");
    expect(after[0]?.currentSheet?.breaks).toEqual([{ minCartons: 10, unitCost: 1100 }]);
    const queue = costRequestPageDtoSchema.parse(
      (await call("GET", "/cost-requests?status=FULFILLED")).data,
    );
    expect(queue.items.map((r) => r.sku)).toEqual([XANH_SKU]);
  });

  it("the revision SKU has a comparison and its parent's sheet as copy candidate", async () => {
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
    expect(candidates.map((c) => c.sku)).toEqual([XANH_SKU]);
    const open = costRequestPageDtoSchema.parse(
      (await call("GET", "/cost-requests?status=OPEN")).data,
    );
    expect(open.items.find((r) => r.sku === XANH_REVISION_SKU.sku)?.revisionOf?.sku).toBe(XANH_SKU);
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
    expect((await call("GET", "/cost-requests")).status).toBe(200);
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
