/**
 * Mock of the hint beside the quote's "Kho dự kiến xuất" (owner decision 2026-12-06, BE
 * `QuoteWarehouseAvailabilityController`) and of `quotedWarehouse` on an order's shipping-warehouse options — through the
 * real axios + the feature api layers, so the mock's shape is what the schemas parse.
 */

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { WAREHOUSE_CAPACITY_PERMISSIONS } from "@/constants";
import { getShippingWarehouseOptions } from "@/features/order/shipping-warehouse-api";
import {
  checkWarehouseAvailability,
  getQuoteWarehouseAvailability,
} from "@/features/quote/warehouse-availability-api";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";

import { activateMockAdapter } from "./mock-adapter";
import { WF02_SEED_ORDERS } from "./mock-contract-orders";
import { mockQuotes, resetQuoteMockStore } from "./mock-quote-store";
import { MOCK_WAREHOUSE_ID } from "./mock-routes-goods-receipts-store";
import { resetOrderMockStore } from "./mock-routes-orders";
import { mockGrantsOf } from "./mock-user-grants";

const originalAdapter = api.defaults.adapter;
const SALE = "USER-SALE-01";
const SALES_MANAGER = "USER-SM-01";

function actAs(userId: string) {
  useAuthStore.setState({
    user: {
      userId,
      fullName: "T",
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

async function statusOf(promise: Promise<unknown>): Promise<number> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) return error.status;
    throw error;
  }
  return 200;
}

beforeAll(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
});
afterEach(() => {
  resetQuoteMockStore();
  resetOrderMockStore();
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("POST /quotes/warehouse-availability (mock)", () => {
  it("Sale: one option per active warehouse, cartons it could promise; m³ only with warehouse-capacity:READ", async () => {
    actAs(SALE);
    const result = await checkWarehouseAvailability({ lines: [{ sku: "LY12OZ-A", cartons: 60 }] });
    const hcm = result.warehouses.find((w) => w.warehouseId === MOCK_WAREHOUSE_ID);
    expect(hcm).toMatchObject({
      warehouseCode: "HCM",
      warehouseName: "Kho Hồ Chí Minh",
      holdsEveryLine: false,
      availableCartons: 40,
      lines: [{ sku: "LY12OZ-A", cartons: 60, availableCartons: 40 }],
      exceedsProjected: false,
    });
    expect(hcm?.lines[0]?.lineId).toBeUndefined();
    expect(result.quoteId).toBeUndefined();
    const seesRoom = mockGrantsOf(SALE).has(WAREHOUSE_CAPACITY_PERMISSIONS.read);
    expect(hcm?.projectedFreeM3 != null).toBe(seesRoom);
  });

  it("cartons past 3000 → 400; Sales Manager (no sales-quotes:UPDATE) → 403", async () => {
    actAs(SALE);
    expect(await statusOf(api.post("/quotes/warehouse-availability", { lines: [] }))).toBe(400);
    expect(
      await statusOf(
        api.post("/quotes/warehouse-availability", { lines: [{ sku: "A", cartons: 3001 }] }),
      ),
    ).toBe(400);
    actAs(SALES_MANAGER);
    expect(await statusOf(checkWarehouseAvailability({ lines: [{ sku: "A", cartons: 1 }] }))).toBe(
      403,
    );
  });
});

describe("GET /quotes/{id}/warehouse-availability (mock)", () => {
  it("the quote's lines and the warehouse it names", async () => {
    actAs(SALE);
    const quote = mockQuotes()[0];
    if (!quote) throw new Error("no seed quote");
    quote.originWarehouseId = MOCK_WAREHOUSE_ID;
    const result = await getQuoteWarehouseAvailability(quote.id);
    expect(result.quoteId).toBe(quote.id);
    expect(result.originWarehouse).toEqual({
      warehouseId: MOCK_WAREHOUSE_ID,
      warehouseCode: "HCM",
      warehouseName: "Kho Hồ Chí Minh",
    });
    expect(result.warehouses[0]?.lines.map((line) => line.lineId)).toEqual(
      quote.lines.map((line) => line.id),
    );
    expect(await statusOf(getQuoteWarehouseAvailability("missing"))).toBe(404);
  });
});

describe("GET /orders/{id}/shipping-warehouse/options — quotedWarehouse (mock)", () => {
  it("the converted quote's warehouse; absent when the quote names none", async () => {
    actAs(SALE);
    const orderId = WF02_SEED_ORDERS.demo.orderId;
    expect((await getShippingWarehouseOptions(orderId)).quotedWarehouse).toBeUndefined();
    const quote = mockQuotes().find((q) => q.convertedOrderId === orderId);
    if (!quote) throw new Error("no converted seed quote");
    quote.originWarehouseId = MOCK_WAREHOUSE_ID;
    expect((await getShippingWarehouseOptions(orderId)).quotedWarehouse).toEqual({
      warehouseId: MOCK_WAREHOUSE_ID,
      warehouseCode: "HCM",
      warehouseName: "Kho Hồ Chí Minh",
    });
  });
});
