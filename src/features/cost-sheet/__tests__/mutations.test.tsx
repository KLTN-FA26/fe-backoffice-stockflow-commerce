/**
 * What a cost write refreshes: the sheets, the costing screen and the pricing requests (a request turns COSTED or
 * RETURNED), the draft quotes' price check (under the quotes root), the work home's counts and the assistant's work
 * queue, and the margin policy's history (an override is written there, `MarginPolicyService.putOverride`).
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ASSISTANT_QUERY_ROOT } from "@/constants/assistant";
import { DASHBOARD_QUERY_KEYS } from "@/constants/dashboard";
import { QUOTE_PRICE_CHECK } from "@/constants/quote-costing";
import { ApiError } from "@/lib/api/error";

import { deleteMarginOverride } from "../api";

import {
  useDeleteMarginOverride,
  useEnterPricingCosts,
  useExtendCostSheet,
  usePutMarginOverride,
  useReturnCosting,
} from "../mutations";

import type { ReactNode } from "react";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  extendCostSheet: vi.fn(async () => ({})),
  putMarginOverride: vi.fn(async () => ({})),
  deleteMarginOverride: vi.fn(async () => ({})),
}));
vi.mock("../pricing-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../pricing-api")>()),
  enterPricingCosts: vi.fn(async () => ({})),
  returnCosting: vi.fn(async () => undefined),
}));

/** Each hook takes its own variables; the test only runs them. */
type Runner = () => { mutateAsync: (vars: unknown) => Promise<unknown> };
const runner = (hook: () => unknown) => hook as Runner;

const KEYS = {
  priceCheck: ["quotes", QUOTE_PRICE_CHECK.queryKey, "[]"],
  pricingRequests: ["pricing-requests", "list", {}],
  facts: ["pricing-costing", "facts", "r1"],
  workQueue: [DASHBOARD_QUERY_KEYS.count, "work-queue", "/pricing-requests", {}],
  assistant: [ASSISTANT_QUERY_ROOT, "work-queue"],
  marginHistory: ["margin-policy", "changes", 0, 20, {}],
} as const;
/** Seeded too, outside KEYS: only a stale refusal reloads it. */
const SHEET = ["cost-sheets", "detail", "s1"] as const;

function seeded() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  for (const key of [...Object.values(KEYS), SHEET]) client.setQueryData(key, { cached: true });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const invalidated = (key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated;
  return { wrapper, invalidated };
}

describe("cost writes refresh the price check, the requests and the work counts", () => {
  it.each([
    ["enter costs", runner(useEnterPricingCosts)],
    ["return to Sales", runner(useReturnCosting)],
    ["extend", runner(useExtendCostSheet)],
    ["override", runner(usePutMarginOverride)],
    ["override removal", runner(useDeleteMarginOverride)],
  ] as const)("%s", async (_name, useHook) => {
    const { wrapper, invalidated } = seeded();
    const { result } = renderHook(useHook, { wrapper });
    await act(async () => {
      await result.current.mutateAsync({});
    });
    for (const key of Object.values(KEYS)) expect(invalidated(key), String(key)).toBe(true);
  });
});

describe("a band removed meanwhile is stale, not a dead end", () => {
  it("COST_SHEET_NOT_FOUND on removing a band reloads the sheets", async () => {
    vi.mocked(deleteMarginOverride).mockRejectedValueOnce(
      new ApiError(404, "COST_SHEET_NOT_FOUND", "Cost sheet x has no band of its own"),
    );
    const { wrapper, invalidated } = seeded();
    const { result } = renderHook(runner(useDeleteMarginOverride), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({}).catch(() => undefined);
    });
    expect(invalidated(["cost-sheets", "detail", "s1"])).toBe(true);
  });
});
