import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";

import { listMyOrders } from "../api";

afterEach(() => vi.restoreAllMocks());

const emptyPage = {
  items: [],
  page: 0,
  size: 10,
  totalElements: 0,
  totalPages: 0,
  hasNext: false,
  hasPrevious: false,
};

describe("customer order list — thứ tự do BE", () => {
  it("GET /orders/me không gửi sort (BE trả mới cập nhật trước)", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({ data: emptyPage });
    await listMyOrders({ page: 0, size: 10 });
    const params = get.mock.calls[0]?.[1]?.params as URLSearchParams;
    expect(get.mock.calls[0]?.[0]).toBe("/orders/me");
    expect(params.has("sort")).toBe(false);
    expect(params.get("size")).toBe("10");
  });
});
