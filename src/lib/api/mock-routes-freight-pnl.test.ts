/**
 * Contract test: mock báo cáo lãi / lỗ vận chuyển (`GET /reports/freight-pnl`) trả đúng hình dạng màn parse, kỳ theo
 * tháng ký hợp đồng (YYYY-MM, tối đa 12 tháng), mặc định lỗ nặng nhất trước và đơn chưa ra giá cuối, sắp xếp theo cột BE
 * nhận, tổng của cả bộ lọc (không theo trang), 404 khách không có, và chỉ cho `reporting-freight-pnl:READ` — Sale bị 403.
 */

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { todayIso } from "@/lib/date-range";
import { useAuthStore } from "@/lib/auth/auth-store";

import { getFreightPnl } from "@/features/freight-pnl/api";

import { activateMockAdapter } from "./mock-adapter";
import { mockFreightPnlRows } from "./mock-freight-pnl-store";

vi.setConfig({ testTimeout: 30_000 });

const originalAdapter = api.defaults.adapter;

function signIn(userId: string, role: string) {
  useAuthStore.setState({
    user: {
      userId,
      username: userId.toLowerCase(),
      fullName: userId,
      email: `${userId.toLowerCase()}@example.test`,
      roles: [role],
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    status: "authenticated",
    isAuthenticated: true,
    impersonatedRole: null,
  });
}

/** Mười hai tháng tới tháng này — đủ mọi đơn của seed (18 đơn ký cách nhau 5 ngày). */
const thisMonth = todayIso().slice(0, 7);
const yearAgo = (() => {
  const [y, m] = thisMonth.split("-").map(Number);
  const index = (y ?? 0) * 12 + (m ?? 1) - 1 - 11;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
})();
const WIDE = { from: yearAgo, to: thisMonth, page: 0, size: 50 };

beforeAll(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("mock GET /reports/freight-pnl", () => {
  it("Kế toán: đủ đơn, lỗ nặng nhất trước, chưa ra giá cuối; tổng cả bộ lọc", async () => {
    signIn("USER-ACC-01", "Accountant");
    const page = await getFreightPnl(WIDE);
    expect(page.totalElements).toBe(mockFreightPnlRows().length);
    const margins = page.items.map((row) => row.margin);
    const priced = margins.filter((m): m is number => m !== null);
    expect(priced).toEqual([...priced].sort((a, b) => a - b));
    expect(priced[0]).toBeLessThan(0);
    expect(margins.slice(priced.length).every((m) => m === null)).toBe(true);
    expect(page.items.some((row) => row.notPricedReason === "TIMED_OUT")).toBe(true);
    expect(page.totals?.orders).toBe(page.totalElements);
    expect(page.totals?.margin).toBe(priced.reduce((sum, m) => sum + m, 0));
    expect(page.items.every((row) => !!row.contractSignedOn)).toBe(true);
  });

  it("sắp xếp theo cột BE nhận; kỳ sai / quá 12 tháng → 400; khách không có → 404", async () => {
    signIn("USER-ACC-01", "Accountant");
    const byNumber = await getFreightPnl({ ...WIDE, sort: "orderNumber,desc" });
    const numbers = byNumber.items.map((row) => row.orderNumber ?? "");
    expect(numbers).toEqual([...numbers].sort().reverse());
    const status = (error: unknown) => (error instanceof ApiError ? error.status : 0);
    await expect(getFreightPnl({ ...WIDE, from: "2026-12-01" })).rejects.toSatisfy(
      (error: unknown) => status(error) === 400,
    );
    await expect(getFreightPnl({ ...WIDE, from: "2020-01" })).rejects.toSatisfy(
      (error: unknown) => status(error) === 400,
    );
    await expect(
      getFreightPnl({ ...WIDE, customerId: "00000000-0000-4000-8000-00000000dead" }),
    ).rejects.toSatisfy(
      (error: unknown) => error instanceof ApiError && error.code === "CUSTOMER_NOT_FOUND",
    );
  });

  it("phân trang: tổng không đổi theo trang; lọc theo khách chỉ còn đơn của khách đó", async () => {
    signIn("USER-ADMIN-01", "System Admin");
    const first = await getFreightPnl({ ...WIDE, size: 5 });
    const second = await getFreightPnl({ ...WIDE, page: 1, size: 5 });
    expect(first.items).toHaveLength(5);
    expect(second.totals).toEqual(first.totals);
    const customerId = first.items[0]?.customerId ?? "";
    const one = await getFreightPnl({ ...WIDE, customerId });
    expect(one.items.every((row) => row.customerId === customerId)).toBe(true);
    expect(one.totals?.orders ?? 0).toBeLessThan(first.totals?.orders ?? 0);
  });

  it("Sale (không có reporting-freight-pnl:READ) → 403", async () => {
    signIn("USER-SALE-01", "Sales Staff");
    await expect(getFreightPnl(WIDE)).rejects.toSatisfy(
      (error: unknown) => error instanceof ApiError && error.status === 403,
    );
  });
});
