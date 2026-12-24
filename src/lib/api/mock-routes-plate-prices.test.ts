/**
 * Contract test: the mock plate price list answers in the shape the feature's api parses and refuses as the BE does (one
 * price per method and product type, version, seed grants). A saved price fills the plate sets that waited for one and
 * re-prices the ones nobody pays yet; a cost corrected by hand stays.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";

import {
  getPlatePriceChanges,
  getPlatePrices,
  removePlatePrice,
  savePlatePrice,
} from "@/features/plate-price/api";

import { activateMockAdapter } from "./mock-adapter";
import { resetPlatePriceMock } from "./mock-plate-price-store";
import { mockPlateSets, resetMockPlateSets } from "./mock-plate-set-store";
import { mockPlateWork } from "./mock-plate-work";
import { XANH_SKU } from "./mock-quote-seed";
import { registerPlatePriceMockRoutes } from "./mock-routes-plate-prices";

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

function signInAs(userId: string) {
  useAuthStore.setState({
    user: {
      userId,
      username: userId,
      fullName: "Quản lý KD",
      email: "sm@example.test",
      roles: ["Sales Manager"],
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
    isAuthenticated: true,
    impersonatedRole: null,
  });
}

beforeAll(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
  registerPlatePriceMockRoutes();
});
beforeEach(() => {
  resetPlatePriceMock();
  resetMockPlateSets();
  signInAs("USER-SM-01");
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

const price = (over: Record<string, unknown> = {}) => ({
  methodCode: "DRY_OFFSET",
  productTypeId: null,
  unitPrice: 450_000,
  version: null,
  note: null,
  ...over,
});
const methodOf = async (code: string) =>
  (await getPlatePrices()).methods.find((method) => method.code === code);
const setOf = (sku: string) => mockPlateSets().find((set) => set.skus[0]?.sku === sku);

describe("mock bảng giá khuôn", () => {
  it("in offset khô chưa có giá và có bộ chờ; đặt giá thì bộ chờ có tiền", async () => {
    expect(await methodOf("DRY_OFFSET")).toMatchObject({ general: null, waitingSets: 1 });
    const saved = await savePlatePrice(price());
    expect(saved.methods.find((method) => method.code === "DRY_OFFSET")).toMatchObject({
      general: { unitPrice: 450_000, version: 0 },
      waitingSets: 0,
    });
    expect(setOf("LY-GIAY-DEMO-12OZ-DO")).toMatchObject({ unitPrice: 450_000, cost: 1_800_000 });
    const [latest] = (await getPlatePriceChanges(0, 20)).items;
    expect(latest).toMatchObject({
      action: "CREATE",
      unitPriceBefore: null,
      unitPriceAfter: 450_000,
    });
  });

  it("đổi giá: bộ chưa làm và chưa thu theo giá mới, bộ đang dùng giữ nguyên", async () => {
    const inUse = mockPlateSets().filter(
      (set) => set.status === "IN_USE" && set.methodCode === "FLEXO",
    );
    const before = inUse.map((set) => set.cost);
    const general = (await methodOf("FLEXO"))?.general;
    await savePlatePrice(
      price({ methodCode: "FLEXO", unitPrice: 550_000, version: general?.version }),
    );
    expect(mockPlateWork(XANH_SKU)).toMatchObject({
      decision: "REQUIRED",
      makings: [{ plateCount: 3, unitPrice: 550_000, amount: 1_650_000 }],
    });
    expect(inUse.map((set) => set.cost)).toEqual(before);
  });

  it("xoá giá: bộ đã có tiền giữ nguyên", async () => {
    const general = (await methodOf("FLEXO"))?.general;
    if (!general) throw new Error("seed missing");
    const left = await removePlatePrice({ id: general.id, version: general.version });
    expect(left.methods.find((method) => method.code === "FLEXO")?.general).toBeNull();
    expect(setOf(XANH_SKU)?.cost).toBe(1_500_000);
  });

  it("từ chối như BE: giá không dương, cách in lạ, version cũ, không có quyền", async () => {
    const seeded = (await methodOf("FLEXO"))?.general;
    const bad = await errorOf(api.put("/plate-prices", price({ unitPrice: 0 })));
    expect([bad.status, bad.code]).toEqual([400, "PLATE_PRICE_INVALID"]);
    const unknown = await errorOf(savePlatePrice(price({ methodCode: "NOPE" })));
    expect([unknown.status, unknown.code]).toEqual([404, "PRINT_METHOD_NOT_FOUND"]);
    // The method has a price already: a "new" one, or a version read before someone else's save
    for (const version of [null, (seeded?.version ?? 0) + 1]) {
      const stale = await errorOf(savePlatePrice(price({ methodCode: "FLEXO", version })));
      expect([stale.status, stale.code]).toEqual([409, "OPTIMISTIC_LOCK"]);
    }
    signInAs("USER-SALE-01");
    expect((await getPlatePrices()).methods.length).toBeGreaterThan(0);
    expect((await errorOf(savePlatePrice(price()))).status).toBe(403);
  });
});
