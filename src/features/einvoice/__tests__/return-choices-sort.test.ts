import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";

import { listOrderReturnChoices } from "../api";

afterEach(() => vi.restoreAllMocks());

describe("e-invoice return choices — thứ tự do BE", () => {
  it("GET /returns?orderId= không gửi sort", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({
      data: {
        items: [],
        page: 0,
        size: 50,
        totalElements: 0,
        totalPages: 0,
        hasNext: false,
        hasPrevious: false,
      },
    });
    await listOrderReturnChoices("o-1");
    const params = get.mock.calls[0]?.[1]?.params as URLSearchParams;
    expect(get.mock.calls[0]?.[0]).toBe("/returns");
    expect(params.get("orderId")).toBe("o-1");
    expect(params.has("sort")).toBe(false);
  });
});
