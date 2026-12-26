/**
 * Contract test: the mock margin policy answers in the shape the feature's api parses, and refuses as the BE does
 * (`MarginPolicyService`: version, MARGIN_POLICY_INVALID with its field, a type without a pair on removal, the seed's
 * grants). The policy is the mock cost store's: what is saved here moves the bands the quote's price check reads, and
 * the impact preview measures the mock's draft quotes.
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
import { MOCK_CUP_PAPER_WHITE, mockBandAt } from "./mock-cost-store";
import { resetMarginMockStore } from "./mock-margin-policy-store";
import { TSM_SKU } from "./mock-quote-seed";
import { resetQuoteMockStore } from "./mock-quote-store";
import { registerMarginPolicyMockRoutes } from "./mock-routes-margin-policy";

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

/** Seed grants (`mock-user-grants`): USER-SM-01 Sales Manager (UPDATE), USER-PC-01 coordinator (READ), USER-SALE-01 none. */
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
  registerMarginPolicyMockRoutes();
});
beforeEach(() => {
  resetMarginMockStore();
  resetQuoteMockStore();
  signInAs("USER-SM-01");
});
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
    expect(seeded.productTypes).toHaveLength(7);
    expect(seeded.productTypes.at(-1)).toMatchObject({ code: "BOX_KRAFT_WHITE", shape: "BOX" });
    const saved = await saveMarginDefaults(body);
    expect(saved.defaults.version).toBe(1);
    const history = await getMarginChanges(0, 20, {});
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
    const history = await getMarginChanges(0, 20, {});
    expect(history.items[0]).toMatchObject({
      layer: "PRODUCT_TYPE",
      minAfter: null,
      note: "Về theo công ty",
    });
  });

  it("quyền theo seed: Điều phối SX chỉ xem, Sale không xem", async () => {
    signInAs("USER-PC-01");
    expect((await getMarginPolicy()).productTypes).toHaveLength(7);
    expect((await errorOf(saveMarginDefaults(body))).status).toBe(403);
    signInAs("USER-SALE-01");
    expect((await errorOf(getMarginPolicy())).status).toBe(403);
  });

  it("chính sách lưu ở đây là chính sách giá sàn / đề xuất của báo giá đọc", async () => {
    // TSM: giá vốn 1.000 đ từ 20 thùng (mock-cost-store); công ty 10 / 30 % → 1.100 / 1.300
    expect(mockBandAt(TSM_SKU, 40).band).toMatchObject({ floor: 1100, suggested: 1300 });
    await saveTypePair({
      typeId: MOCK_CUP_PAPER_WHITE,
      body: { version: null, minMarkupPercent: 15, targetMarkupPercent: 40, note: null },
    });
    expect(mockBandAt(TSM_SKU, 40).band).toMatchObject({ floor: 1150, suggested: 1400 });
    await saveMarginDefaults({ ...body, minMarkupPercent: 10, targetMarkupPercent: 30 });
    // the type's pair wins over the company's; the company's step (100 đ) rounds the suggestion
    expect(mockBandAt(TSM_SKU, 40).band).toMatchObject({ floor: 1150, suggested: 1400 });
  });

  it("xem tác động đo báo giá nháp của mock và không ghi gì", async () => {
    // QT-20261203-9003 (DRAFT): TSM 40 thùng 1.250 đ, trong khung 1.100 - 1.300 → dưới sàn khi sàn lên 26 %
    const result = await previewMarginImpact({
      layer: "PRODUCT_TYPE",
      key: MOCK_CUP_PAPER_WHITE,
      minMarkupPercent: 26,
      targetMarkupPercent: 40,
    });
    expect(result.draftQuotes).toBeGreaterThan(0);
    expect(result.tiersNewlyBelowFloor).toBeGreaterThan(0);
    expect(result.quotes.find((q) => q.quoteNumber === "QT-20261203-9003")?.tiers).toEqual([
      expect.objectContaining({
        sku: TSM_SKU,
        cartons: 40,
        zoneBefore: "DISCRETION",
        zoneAfter: "BELOW_FLOOR",
        floorBefore: 1100,
        floorAfter: 1260,
      }),
    ]);
    const unchanged = await previewMarginImpact({
      layer: "DEFAULT",
      minMarkupPercent: 10,
      targetMarkupPercent: 30,
      suggestedPriceStep: 1,
    });
    expect(unchanged.quotes).toEqual([]);
    expect((await getMarginChanges(0, 20, {})).items).toHaveLength(0);
  });

  it("lọc lịch sử theo lớp và khoảng thời gian (to không gồm)", async () => {
    await saveMarginDefaults(body);
    await saveTypePair({
      typeId: PET,
      body: { version: null, minMarkupPercent: 15, targetMarkupPercent: 40, note: null },
    });
    expect((await getMarginChanges(0, 20, { layer: "PRODUCT_TYPE" })).items).toHaveLength(1);
    expect((await getMarginChanges(0, 20, { layer: "DEFAULT" })).items).toHaveLength(3);
    const now = Date.now();
    const later = new Date(now + 60_000).toISOString();
    expect((await getMarginChanges(0, 20, { from: later })).items).toHaveLength(0);
    expect((await getMarginChanges(0, 20, { to: later })).items).toHaveLength(4);
    expect(
      (await getMarginChanges(0, 20, { to: new Date(now - 60_000).toISOString() })).items,
    ).toHaveLength(0);
  });
});
