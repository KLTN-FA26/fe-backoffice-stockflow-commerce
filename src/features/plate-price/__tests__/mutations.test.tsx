/**
 * What a saved or removed plate price refreshes: the list, the plate sets it priced, the quotes and pricing requests that
 * show their plate work, and the plate options of a design under approval.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { QUERY_ROOTS } from "@/lib/api/query-roots";

import { useRemovePlatePrice, useSavePlatePrice } from "../mutations";
import { platePriceKeys } from "../queries";
import { priceList } from "./fixtures";

import type { ReactNode } from "react";

vi.mock("../api", () => ({
  savePlatePrice: vi.fn(async () => priceList),
  removePlatePrice: vi.fn(async () => priceList),
  getPlatePrices: vi.fn(),
  getPlatePriceChanges: vi.fn(),
}));

const KEYS = [
  platePriceKeys.list(),
  platePriceKeys.changes(0, 20),
  [...QUERY_ROOTS.plateSets, "detail", "set-1"],
  [...QUERY_ROOTS.quotes, "detail", "quote-1"],
  [...QUERY_ROOTS.pricingRequests, "detail", "request-1"],
  [...QUERY_ROOTS.designs, "plate-options", "design-1"],
];

function seeded() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  for (const key of KEYS) client.setQueryData(key, { cached: true });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

describe("a plate price saved or removed refreshes every screen showing plate money", () => {
  it("save", async () => {
    const { client, wrapper } = seeded();
    const { result } = renderHook(() => useSavePlatePrice(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({
        methodCode: "FLEXO",
        productTypeId: null,
        unitPrice: 500000,
        version: null,
        note: null,
      });
    });
    for (const key of KEYS) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
  });

  it("removal", async () => {
    const { client, wrapper } = seeded();
    const { result } = renderHook(() => useRemovePlatePrice(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ id: "p", version: 0 });
    });
    for (const key of KEYS) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
  });
});
