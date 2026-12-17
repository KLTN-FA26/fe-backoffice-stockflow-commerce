/**
 * What a cost write refreshes: the sheets and the queue, the draft quotes' price check (under the quotes root), the
 * work home's counts and the assistant's work queue (a request fulfilled or cancelled leaves them), and the margin
 * policy's history (an override is written there, `MarginPolicyService.putOverride`).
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
  useCancelCostRequest,
  useDeleteMarginOverride,
  useEnterCostSheet,
  useExtendCostSheet,
  usePutMarginOverride,
} from "../mutations";

import type { ReactNode } from "react";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  enterCostSheet: vi.fn(async () => ({})),
  extendCostSheet: vi.fn(async () => ({})),
  putMarginOverride: vi.fn(async () => ({})),
  deleteMarginOverride: vi.fn(async () => ({})),
}));
vi.mock("../request-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../request-api")>()),
  askCost: vi.fn(async () => ({})),
  cancelCostRequest: vi.fn(async () => ({})),
}));

/** Each hook takes its own variables; the test only runs them. */
type Runner = () => { mutateAsync: (vars: unknown) => Promise<unknown> };
const runner = (hook: () => unknown) => hook as Runner;

const KEYS = {
  priceCheck: ["quotes", QUOTE_PRICE_CHECK.queryKey, "[]"],
  queue: ["cost-requests", "list", {}],
  workQueue: [DASHBOARD_QUERY_KEYS.count, "work-queue", "/cost-requests", {}],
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

describe("cost writes refresh the price check, the queue and the work counts", () => {
  it.each([
    ["enter", runner(useEnterCostSheet)],
    ["extend", runner(useExtendCostSheet)],
    ["override", runner(usePutMarginOverride)],
    ["override removal", runner(useDeleteMarginOverride)],
    ["request cancel", runner(useCancelCostRequest)],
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
