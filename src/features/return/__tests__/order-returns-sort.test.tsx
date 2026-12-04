import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";

import { useOrderReturns } from "../queries";

import type { ReactNode } from "react";

afterEach(() => vi.restoreAllMocks());

describe("thẻ trả hàng trên màn đơn — thứ tự do BE", () => {
  it("GET /returns?orderId= không gửi sort", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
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
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    renderHook(() => useOrderReturns("o-1"), { wrapper });
    await waitFor(() => expect(get).toHaveBeenCalled());
    const params = get.mock.calls[0]?.[1]?.params as URLSearchParams;
    expect(params.get("orderId")).toBe("o-1");
    expect(params.has("sort")).toBe(false);
  });
});
