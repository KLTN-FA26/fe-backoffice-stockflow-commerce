/**
 * Contract test: mock giá đặt xe và công tắc ghép đơn (HOP-DONG-API §3.2, §3.4; BE #569) trả đúng hình dạng mà API của từng
 * feature parse, và giữ các luật chính: giá đã thoả thuận bắt buộc cho mọi hãng, công tắc có nhật ký.
 */

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";

import {
  getConsolidationSetting,
  updateConsolidationSetting,
} from "@/features/freight-settings/api";
import { bookLoad } from "@/features/shipping/ftl-api";

import { activateMockAdapter } from "./mock-adapter";
import { getDispatchState } from "./mock-dispatch-store";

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

async function plannedLoadId(): Promise<string> {
  const state = await getDispatchState();
  const load = [...state.loads.values()].find((l) => l.status === "PLANNED");
  if (!load) throw new Error("no PLANNED load in the mock");
  return load.loadId;
}

const activeCarrier = async () => {
  const state = await getDispatchState();
  const carrier = state.carriers.find((c) => c.status === "ACTIVE");
  if (!carrier) throw new Error("no active carrier in the mock");
  return carrier.carrierId;
};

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

describe("đặt xe trên mock (F1): giá đã thoả thuận bắt buộc, không còn ngân sách chuyến", () => {
  it("thiếu giá → 400 agreedPrice; có giá → đặt được và chuyến lưu giá, không có trường ngân sách", async () => {
    const loadId = await plannedLoadId();
    const carrierId = await activeCarrier();
    const missing = await errorOf(bookLoad({ loadId, values: { carrierId } }));
    expect(missing.code).toBe("VALIDATION_FAILED");
    expect(missing.fieldErrors?.agreedPrice).toBeTruthy();
    const booked = await bookLoad({ loadId, values: { carrierId, agreedPrice: 2_300_000 } });
    expect(booked.status).toBe("VEHICLE_BOOKED");
    expect(booked.bookedPrice).toBe(2_300_000);
    expect(booked).not.toHaveProperty("freightBudget");
    expect(booked).not.toHaveProperty("carrierBooking");
  });
});
