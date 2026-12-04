/**
 * Vòng kiểm 3 UX (S5): ô chọn khách của báo giá tìm "Mây" ra khách demo WF-02 "Công ty CP Trà Sữa Mây", vì BE có khách
 * đó trong cùng bảng `customer.customers` — mock trước đây chỉ tìm trong 45 khách của danh sách.
 */

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/auth-store";

import { activateMockAdapter } from "./mock-adapter";
import { WF02_TSM_CUSTOMER_ID } from "./mock-quote-seed";

const originalAdapter = api.defaults.adapter;

beforeAll(() => {
  useAuthStore.setState({
    user: {
      userId: "USER-SALE-01",
      fullName: "T",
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
  // Adapter mock trả 500 ngẫu nhiên 5% số lần gọi (mock-adapter.ts) — ghim Math.random như các test mock khác,
  // không thì test này đỏ khoảng 1/20 lần chạy CI.
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  activateMockAdapter();
});
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("mock GET /customers — tìm khách", () => {
  it("'Mây' finds the WF-02 demo customer Trà Sữa Mây", async () => {
    const { data } = await api.get<{ items: { customerId: string; fullName: string }[] }>(
      "/customers",
      { params: new URLSearchParams({ q: "Mây", status: "ACTIVE" }) },
    );
    expect(data.items.map((c) => c.customerId)).toContain(WF02_TSM_CUSTOMER_ID);
  });
});
