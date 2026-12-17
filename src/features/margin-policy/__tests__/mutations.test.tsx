/**
 * What a saved margin policy refreshes: the policy, the quotes (their price check sits under the quotes root) and the
 * cost sheets, whose breaks show the band the save moves (`CostSheetService.SheetView.band` reads the policy).
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { QUOTE_PRICE_CHECK } from "@/constants/quote-costing";

import { useRemoveTypePair, useSaveMarginDefaults, useSaveTypePair } from "../mutations";

import { policy } from "./fixtures";

import type { ReactNode } from "react";

vi.mock("../api", () => ({
  saveMarginDefaults: vi.fn(async () => policy),
  saveTypePair: vi.fn(async () => policy.productTypes[1]),
  removeTypePair: vi.fn(async () => undefined),
  previewMarginImpact: vi.fn(),
}));

/** Each hook takes its own variables; the test only runs them. */
type Runner = () => { mutateAsync: (vars: unknown) => Promise<unknown> };
const runner = (hook: () => unknown) => hook as Runner;

const SHEET_DETAIL = ["cost-sheets", "detail", "sheet-1"] as const;
const PRICE_CHECK = ["quotes", QUOTE_PRICE_CHECK.queryKey, "[]"] as const;

function seeded() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  for (const key of [SHEET_DETAIL, PRICE_CHECK]) client.setQueryData(key, { cached: true });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const invalidated = (key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated;
  return { wrapper, invalidated };
}

describe("margin policy saves refresh every screen showing a band", () => {
  it.each([
    ["defaults", runner(useSaveMarginDefaults), {}],
    ["type pair", runner(useSaveTypePair), { typeId: "t", body: {} }],
    ["type pair removal", runner(useRemoveTypePair), { typeId: "t", version: 1, note: null }],
  ] as const)("%s", async (_name, useHook, vars) => {
    const { wrapper, invalidated } = seeded();
    const { result } = renderHook(useHook, { wrapper });
    await act(async () => {
      await result.current.mutateAsync(vars);
    });
    expect(invalidated(SHEET_DETAIL)).toBe(true);
    expect(invalidated(PRICE_CHECK)).toBe(true);
  });
});
