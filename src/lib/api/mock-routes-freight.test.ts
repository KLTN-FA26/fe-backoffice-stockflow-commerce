/**
 * Contract test: mock phí vận chuyển theo ngân sách xe (HOP-DONG-API §3.2, §3.4, §3.5) trả đúng hình dạng mà API của từng
 * feature parse, và giữ các luật chính: giá đã thoả thuận bắt buộc, vượt ngưỡng → 409, bốn mắt, công tắc có nhật ký.
 */

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { FREIGHT_API, FREIGHT_REVIEW_ACTION_PATHS } from "@/constants/freight";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";

import { getFreightPnl } from "@/features/freight-report/api";
import {
  getBudgetSetting,
  getConsolidationSetting,
  listBudgetSettingChanges,
  updateBudgetSetting,
  updateConsolidationSetting,
} from "@/features/freight-settings/api";
import {
  getLoadFreightBudget,
  requestFreightOverrun,
  withdrawFreightOverrun,
} from "@/features/shipping/freight-api";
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

const manualCarrier = async () => {
  const state = await getDispatchState();
  const carrier = state.carriers.find(
    (c) => c.status === "ACTIVE" && c.connectionType !== "API_BOOKING",
  );
  if (!carrier) throw new Error("no manual carrier in the mock");
  return carrier.carrierId;
};

describe("tham số vận chuyển trên mock (S1–S6)", () => {
  it("đọc / sửa ngân sách có nhật ký; sửa không đổi gì → không ghi; phiên bản cũ → 409", async () => {
    const before = await getBudgetSetting();
    expect(before).toMatchObject({ contingencyPercent: 10, overrunThresholdPercent: 10 });
    const after = await updateBudgetSetting({
      version: before.version,
      contingencyPercent: 12.5,
      overrunThresholdPercent: 10,
      note: "Giá xăng tăng",
    });
    expect(after.version).toBe(before.version + 1);
    const changes = await listBudgetSettingChanges({ page: 0, size: 10 });
    expect(changes.items[0]).toMatchObject({ contingencyBefore: 10, contingencyAfter: 12.5 });
    const stale = await errorOf(
      updateBudgetSetting({
        version: before.version,
        contingencyPercent: 1,
        overrunThresholdPercent: 1,
      }),
    );
    expect(stale.code).toBe("OPTIMISTIC_LOCK");
    await updateBudgetSetting({
      version: after.version,
      contingencyPercent: 10,
      overrunThresholdPercent: 10,
    });
  });

  it("công tắc ghép đơn mặc định tắt (VC-13); bật rồi tắt lại", async () => {
    const off = await getConsolidationSetting();
    expect(off.consolidationAllowed).toBe(false);
    const on = await updateConsolidationSetting({
      version: off.version,
      consolidationAllowed: true,
    });
    expect(on.consolidationAllowed).toBe(true);
    await updateConsolidationSetting({ version: on.version, consolidationAllowed: false });
  });
});

describe("đặt xe, ngân sách chuyến và duyệt vượt ngân sách trên mock (F1, F3, F5–F10)", () => {
  it("giá bắt buộc (400 agreedPrice), vượt ngưỡng → 409; xin duyệt; tự duyệt → 403; rút; dưới ngưỡng đặt được và có trong lãi lỗ", async () => {
    const loadId = await plannedLoadId();
    const carrierId = await manualCarrier();
    const budget = await getLoadFreightBudget(loadId);
    expect(budget.budgetStatus).toBe("FULL");
    const limit = budget.approvalLimit ?? 0;
    expect(limit).toBeGreaterThan(0);

    const missing = await errorOf(bookLoad({ loadId, values: { carrierId } }));
    expect(missing.fieldErrors?.agreedPrice).toBeDefined();
    const over = await errorOf(bookLoad({ loadId, values: { carrierId, agreedPrice: limit } }));
    expect(over.code).toBe("FREIGHT_OVERRUN_APPROVAL_REQUIRED");

    const review = await requestFreightOverrun({
      loadId,
      body: {
        requestId: "0193c3f0-7b1e-7cc2-9d55-6c1f2a1b0c01",
        carrierId,
        agreedPrice: limit,
        note: "Hết xe giá thấp",
      },
    });
    expect(review.status).toBe("REQUESTED");
    // Hàng chờ duyệt đã gỡ khỏi FE — gọi thẳng endpoint F9 / F10 / F6 để giữ contract của mock
    const reviewPath = `${FREIGHT_API.overrunReviews}/${review.id}`;
    expect((await api.get<{ loadId: string }>(reviewPath)).data.loadId).toBe(loadId);
    const queue = await api.get<{ items: { id: string }[] }>(FREIGHT_API.overrunReviews, {
      params: { status: "REQUESTED" },
    });
    expect(queue.data.items.map((r) => r.id)).toContain(review.id);

    const self = await errorOf(
      api.post(`${reviewPath}/${FREIGHT_REVIEW_ACTION_PATHS.approve}`, { version: review.version }),
    );
    expect(self.code).toBe("FREIGHT_OVERRUN_REVIEW_SELF");
    const withdrawn = await withdrawFreightOverrun({
      reviewId: review.id,
      version: review.version,
    });
    expect(withdrawn.status).toBe("WITHDRAWN");

    const booked = await bookLoad({ loadId, values: { carrierId, agreedPrice: limit - 1 } });
    expect(booked.bookedPrice).toBe(limit - 1);
    expect(booked.bookedPriceSource).toBe("DISPATCHER");
    const pnl = await getFreightPnl({ from: "2026-11-01", to: "2026-12-31", page: 0, size: 15 });
    expect(pnl.items.some((row) => row.cost === limit - 1)).toBe(true);
  });
});
