/**
 * Contract test: the mock margin policy answers in the shape the feature's api parses, and refuses as the BE does
 * (`MarginPolicyService`: version, MARGIN_POLICY_INVALID with its field, a type without a pair on removal).
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";

import {
  getMarginChanges,
  getMarginPolicy,
  previewMarginImpact,
  removeTypePair,
  saveMarginDefaults,
  saveTypePair,
} from "@/features/margin-policy/api";

import { activateMockAdapter } from "./mock-adapter";
import { resetMarginMockStore } from "./mock-margin-policy-store";
import { registerMarginPolicyMockRoutes } from "./mock-routes-margin-policy";

// The shared grants file is P0's: until it lists sales-margin-policies, the actor here holds every grant.
vi.mock("./mock-routes-fulfillment-store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./mock-routes-fulfillment-store")>()),
  currentActor: async () => ({ userId: "USER-SM-01", can: () => true }),
}));
vi.setConfig({ testTimeout: 30_000 });

const originalAdapter = api.defaults.adapter;
const PET = "a4280ab1-b689-176c-99a8-d17344c849d6";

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
  registerMarginPolicyMockRoutes();
  useAuthStore.setState({
    user: {
      userId: "USER-SM-01",
      username: "sm",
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
});
beforeEach(() => resetMarginMockStore());
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

const body = {
  version: 0,
  minMarkupPercent: 12.5,
  targetMarkupPercent: 30,
  suggestedPriceStep: 100,
  costValidityDays: 30,
  costExpiryNoticeDays: 7,
  costDigestTime: "07:30",
  costRequestDueHours: 8,
  priceReviewDueHours: 8,
  note: "Năm mới",
};

describe("mock chính sách biên", () => {
  it("seed như migration; lưu mặc định ghi một dòng lịch sử mỗi trường; version cũ → 409", async () => {
    const seeded = await getMarginPolicy();
    expect(seeded.defaults).toMatchObject({ minMarkupPercent: 10, targetMarkupPercent: 30 });
    expect(seeded.productTypes).toHaveLength(6);
    const saved = await saveMarginDefaults(body);
    expect(saved.defaults.version).toBe(1);
    const history = await getMarginChanges(0, 20);
    expect(history.items.map((c) => c.field).sort()).toEqual(
      ["COST_DIGEST_TIME", "MARKUP", "SUGGESTED_PRICE_STEP"].sort(),
    );
    expect((await errorOf(saveMarginDefaults(body))).code).toBe("OPTIMISTIC_LOCK");
  });

  it("từ chối khung sai bằng MARGIN_POLICY_INVALID kèm trường", async () => {
    const error = await errorOf(saveMarginDefaults({ ...body, minMarkupPercent: 40 }));
    expect(error.code).toBe("MARGIN_POLICY_INVALID");
    expect(Object.keys(error.fieldErrors ?? {})).toEqual(["minMarkupPercent"]);
  });

  it("khung theo loại: đặt (không version), sửa, bỏ; bỏ lần hai → 404", async () => {
    const pair = { minMarkupPercent: 15, targetMarkupPercent: 40, note: null };
    const set = await saveTypePair({ typeId: PET, body: { ...pair, version: null } });
    expect(set.pair?.version).toBe(0);
    expect(
      (await errorOf(saveTypePair({ typeId: PET, body: { ...pair, version: null } }))).code,
    ).toBe("OPTIMISTIC_LOCK");
    await removeTypePair({ typeId: PET, version: 0, note: "Về theo công ty" });
    expect((await errorOf(removeTypePair({ typeId: PET, version: 0, note: null }))).code).toBe(
      "PRINT_PRODUCT_TYPE_NOT_FOUND",
    );
    const history = await getMarginChanges(0, 20);
    expect(history.items[0]).toMatchObject({
      layer: "PRODUCT_TYPE",
      minAfter: null,
      note: "Về theo công ty",
    });
  });

  it("xem tác động trả đúng hình dạng và không ghi gì", async () => {
    const result = await previewMarginImpact({
      layer: "PRODUCT_TYPE",
      key: PET,
      minMarkupPercent: 10,
      targetMarkupPercent: 30,
    });
    expect(result.quotes).toEqual([]);
    expect((await getMarginChanges(0, 20)).items).toHaveLength(0);
  });
});
