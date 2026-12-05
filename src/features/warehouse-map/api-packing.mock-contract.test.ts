/**
 * Contract: thùng thật của bản đồ 3D (owner 2026-12-05) — gọi handler mock thật của
 * `GET /inventory/stock-packages/bin-packing/warehouse` và `/shelf` rồi parse bằng `beBinPackingsSchema`.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { activateMockAdapter } from "@/lib/api/mock-adapter";
import { resetReceiptMockStore } from "@/lib/api/mock-routes-goods-receipts-store";
import { resetInventoryMockState } from "@/lib/api/mock-routes-inventory";
import { useAuthStore } from "@/lib/auth/auth-store";

import { seedMockCartons } from "@/test/mock-cartons";

import { MOCK_WAREHOUSE_ID } from "@/lib/api/mock-routes-goods-receipts-store";

import { getShelfPacking, getWarehousePacking } from "./api-cartons";

// Mỗi request mock trễ ~215ms (Math.random = 0.05).
vi.setConfig({ testTimeout: 30_000 });

const originalAdapter = api.defaults.adapter;
// Bin không có thùng tồn đầu kỳ của seed — thùng của test là duy nhất ở đó
const BIN = "HCM-A01-1-B";

beforeAll(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
});
beforeEach(async () => {
  useAuthStore.setState({
    user: {
      // Quản trị demo giữ inventory-stock-packages:READ (route kiểm quyền như BE)
      userId: "USER-ADMIN-01",
      username: "USER-ADMIN-01",
      fullName: "USER-ADMIN-01",
      email: "manager@example.test",
      roles: [],
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
    isAuthenticated: true,
    impersonatedRole: null,
  });
  await seedMockCartons([
    { lpn: "LPN-20261120-000002", location: BIN },
    { lpn: "LPN-20261120-000001", location: BIN },
    { lpn: "LPN-20261120-000003", location: BIN, status: "CONSUMED" },
    { lpn: "LPN-20261120-000004", location: "HCM-A01-1-C" },
  ]);
});
afterEach(() => {
  resetInventoryMockState();
  resetReceiptMockStore();
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("xếp thử cả kho / một kệ — mock route parse qua schema bản đồ", () => {
  it("cả kho: chỉ ô có thùng, mỗi thùng thật mang LPN và cỡ mm", async () => {
    const bins = await getWarehousePacking(MOCK_WAREHOUSE_ID);
    const b = bins.find((bin) => bin.locationCode === BIN);
    expect(b?.placed.map((carton) => carton.lpn).sort()).toEqual([
      "LPN-20261120-000001",
      "LPN-20261120-000002",
    ]);
    expect(b?.countHidden).toBe(false);
    expect(bins.every((bin) => bin.placed.length + bin.left.length > 0)).toBe(true);
  });

  it("một kệ: mọi ô của kệ đó, cả ô trống; kệ khác không lẫn vào", async () => {
    const bins = await getShelfPacking(MOCK_WAREHOUSE_ID, "a01");
    expect(bins.length).toBeGreaterThan(0);
    expect(bins.every((bin) => bin.locationCode.startsWith("HCM-A01-"))).toBe(true);
    expect(bins.some((bin) => bin.placed.length === 0)).toBe(true);
  });
});
