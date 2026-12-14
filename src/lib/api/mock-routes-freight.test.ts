/**
 * Contract test: mock công tắc ghép đơn (HOP-DONG-API §3.4; BE #569) trả đúng hình dạng mà API của feature parse, công tắc có
 * nhật ký. Đặt xe có giá đã bỏ (XR-2) — giá đặt xe chỉ còn đọc ở chuyến cũ.
 */

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";

import {
  getConsolidationSetting,
  updateConsolidationSetting,
} from "@/features/freight-settings/api";

import { activateMockAdapter } from "./mock-adapter";

vi.setConfig({ testTimeout: 30_000 });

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

beforeAll(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
  useAuthStore.setState({
    user: {
      userId: "USER-ADMIN-01",
      username: "admin",
      fullName: "Admin",
      email: "admin@example.test",
      roles: ["System Admin"],
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
    isAuthenticated: true,
    impersonatedRole: null,
  });
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("công tắc ghép đơn trên mock (S4–S6)", () => {
  it("mặc định tắt (VC-13); bật rồi tắt lại; phiên bản cũ → 409", async () => {
    const off = await getConsolidationSetting();
    expect(off.consolidationAllowed).toBe(false);
    const on = await updateConsolidationSetting({
      version: off.version,
      consolidationAllowed: true,
    });
    expect(on.consolidationAllowed).toBe(true);
    const stale = await errorOf(
      updateConsolidationSetting({ version: off.version, consolidationAllowed: false }),
    );
    expect(stale.code).toBe("OPTIMISTIC_LOCK");
    await updateConsolidationSetting({ version: on.version, consolidationAllowed: false });
  });
});
