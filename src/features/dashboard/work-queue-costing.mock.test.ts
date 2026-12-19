/**
 * Mock mode: the cost rows of "Việc của bạn" count from P3's mock store (`mock-routes-cost-sheet`), and the pricing requests' mock
 * (`mock-routes-pricing-requests`), the same routes the "Yêu cầu xin giá", "Đổi phương án" and "Giá vốn & khung giá" lists read — the number on the row is the number of rows its list shows.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { resetMockCosts } from "@/lib/api/mock-cost-store";
import { activateMockAdapter } from "@/lib/api/mock-adapter";
import { seedMockPricingRequests } from "@/lib/api/mock-pricing-request-store";
import { useAuthStore } from "@/lib/auth/auth-store";

import { fetchWorkQueueCount } from "./work-queue-api";
import { workQueueCards } from "./work-queues";

import type { WorkQueueRow } from "./work-queues";

vi.setConfig({ testTimeout: 30_000 });

const originalAdapter = api.defaults.adapter;

beforeAll(() => {
  // No random mock failure (the adapter fails 5% of calls otherwise), as `api.mock-contract.test.ts`
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
  useAuthStore.setState({
    user: {
      userId: "USER-ACC-01",
      username: "accountant",
      fullName: "Kế toán",
      email: "acc@example.test",
      roles: [],
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
    isAuthenticated: true,
    impersonatedRole: null,
  });
});
beforeEach(() => {
  resetMockCosts();
  seedMockPricingRequests();
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

const row = (key: string) =>
  workQueueCards("finance", "2026-12-18")
    .flatMap((card) => card.rows)
    .find((r) => r.key === key) as WorkQueueRow;

/** What the list shows for the row's BE parameters: every row of one large page. */
async function listed(r: WorkQueueRow): Promise<number> {
  const { data } = await api.get<{ items: unknown[]; totalElements: number }>(r.path, {
    params: { page: "0", size: "100", ...r.params },
  });
  expect(data.items).toHaveLength(data.totalElements);
  return data.totalElements;
}

describe("cost rows on the mock count what their list shows", () => {
  it.each([
    "pricing-awaiting-cost",
    "pricing-cost-overdue",
    "route-changes-to-cost",
    "cost-sheets-expiring",
  ])("%s", async (key) => {
    const r = row(key);
    const count = await fetchWorkQueueCount(r);
    expect(Number.isInteger(count)).toBe(true);
    expect(count).toBe(await listed(r));
  });

  it("overdue is a part of the requests waiting for a cost", async () => {
    const waiting = await fetchWorkQueueCount(row("pricing-awaiting-cost"));
    expect(await fetchWorkQueueCount(row("pricing-cost-overdue"))).toBeLessThanOrEqual(waiting);
  });
});
