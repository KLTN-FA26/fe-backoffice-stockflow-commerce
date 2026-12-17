/**
 * Mock tiến độ (P8) qua axios thật + lớp api của feature: mock đúng hình BE, lớp api parse được, quyền / 404 như BE.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { getQuoteRequestProgress } from "@/features/design-quote-request/progress-api";
import { getOrderProgress } from "@/features/order/order-progress-api";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";

import { activateMockAdapter } from "./mock-adapter";
import { registerProgressMockRoutes } from "./mock-routes-progress";
import { MOCK_REQUEST_XANH_MAIN } from "./mock-routes-project-quote-requests";

const originalAdapter = api.defaults.adapter;

function actAs(userId: string) {
  useAuthStore.setState({
    user: {
      userId,
      fullName: "Phan Thị Ngọc",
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
  throw new Error("Expected request to fail");
}

beforeAll(() => {
  // The mock server fails 5% of requests at random: pin it off.
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
  registerProgressMockRoutes();
  actAs("USER-SALE-01");
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("mock GET /design-project-quote-requests/{id}/progress", () => {
  it("seven steps the api layer parses: designs approved, cost awaited from the accountant", async () => {
    const progress = await getQuoteRequestProgress(MOCK_REQUEST_XANH_MAIN);
    expect(progress.steps.map((s) => [s.key, s.state])).toEqual([
      ["SALES_REVIEW", "DONE"],
      ["TECHNICAL_REVIEW", "DONE"],
      ["COSTING", "CURRENT"],
      ["DRAFTING", "TODO"],
      ["PRICE_REVIEW", "TODO"],
      ["SENT", "TODO"],
      ["CUSTOMER_ANSWER", "TODO"],
    ]);
    expect(progress.steps[2]?.holder.role).toBe("ACCOUNTANT");
  });

  it("unknown request → 404", async () => {
    expect(await statusOf(getQuoteRequestProgress("f2000000-0000-4000-8000-0000000000ff"))).toBe(
      404,
    );
  });
});

describe("mock GET /fulfillment/orders/{id}/progress", () => {
  it("ten steps per batch the api layer parses", async () => {
    const progress = await getOrderProgress("ORD-2026-0013");
    expect(progress.batches.length).toBeGreaterThan(0);
    for (const batch of progress.batches) expect(batch.steps).toHaveLength(10);
  });

  it("unknown order → 404; a user without sales-orders:READ → 403", async () => {
    expect(await statusOf(getOrderProgress("ORD-NOPE"))).toBe(404);
    actAs("USER-NOBODY");
    expect(await statusOf(getOrderProgress("ORD-2026-0013"))).toBe(403);
    actAs("USER-SALE-01");
  });
});
