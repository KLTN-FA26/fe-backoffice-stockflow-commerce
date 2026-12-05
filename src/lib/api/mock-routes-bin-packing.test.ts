/**
 * Mock xếp thử nhiều ô (bản đồ 3D, owner 2026-12-05) — chạy qua axios thật + `features/warehouse-map/api-cartons.ts`.
 * Như BE `BinPackingService.ofWarehouse / ofShelf`: ô có thùng đang kiểm mù trả rỗng `countHidden` cho người đếm
 * (docs 20 BR-07), người có APPROVE vẫn thấy thùng.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { CYCLE_COUNT_API } from "@/constants/cycle-count";

import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/auth-store";

import { inventoryRequest } from "@/features/inventory/transport";
import { getShelfPacking, getWarehousePacking } from "@/features/warehouse-map/api-cartons";

import { seedMockCartons } from "@/test/mock-cartons";

import { activateMockAdapter } from "./mock-adapter";
import { MOCK_WAREHOUSE_ID, resetReceiptMockStore } from "./mock-routes-goods-receipts-store";
import { resetInventoryMockState } from "./mock-routes-inventory";

vi.setConfig({ testTimeout: 30_000 });

const originalAdapter = api.defaults.adapter;
// Demo grants (mock-user-grants.ts): USER-WH-01 counts (no APPROVE); USER-ADMIN-01 decides.
const COUNTER = "USER-WH-01";
const MANAGER = "USER-ADMIN-01";
const BIN_A = "HCM-A01-1-A";
const BIN_B = "HCM-A01-1-B";

function actAs(userId: string) {
  useAuthStore.setState({
    user: {
      userId,
      username: userId,
      fullName: userId,
      email: `${userId}@example.test`,
      roles: [],
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
    isAuthenticated: true,
    impersonatedRole: null,
  });
}

function planBlindCount(locationCodes: string[]) {
  return inventoryRequest(
    { url: CYCLE_COUNT_API.list, method: "POST", data: { scope: { locationCodes } } },
    z.unknown(),
  );
}

beforeAll(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
});
beforeEach(async () => {
  actAs(MANAGER);
  await seedMockCartons([
    { lpn: "LPN-20261110-000001", location: BIN_A },
    { lpn: "LPN-20261110-000002", location: BIN_B },
  ]);
  await planBlindCount([BIN_A]);
});
afterEach(() => {
  resetInventoryMockState();
  resetReceiptMockStore();
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("bin packings of a warehouse / a shelf under a blind count (docs 20 BR-07)", () => {
  it("a counter gets the counted bin empty and countHidden, the other bin whole", async () => {
    actAs(COUNTER);
    for (const bins of [
      await getWarehousePacking(MOCK_WAREHOUSE_ID),
      await getShelfPacking(MOCK_WAREHOUSE_ID, "A01"),
    ]) {
      const counted = bins.find((bin) => bin.locationCode === BIN_A);
      expect(counted).toMatchObject({ countHidden: true, placed: [], left: [] });
      expect(counted?.fillPercent).toBeUndefined();
      const other = bins.find((bin) => bin.locationCode === BIN_B);
      expect(other?.countHidden).toBe(false);
      expect(other?.placed.length).toBeGreaterThan(0);
    }
  });

  it("whoever decides the count (APPROVE) still sees the counted bin's cartons", async () => {
    const bins = await getShelfPacking(MOCK_WAREHOUSE_ID, "A01");
    const counted = bins.find((bin) => bin.locationCode === BIN_A);
    expect(counted?.countHidden).toBe(false);
    expect(counted?.placed.length).toBeGreaterThan(0);
  });
});
