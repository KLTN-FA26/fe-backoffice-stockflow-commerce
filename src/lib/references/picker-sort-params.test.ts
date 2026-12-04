import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { listActiveVehicleTypes } from "@/features/load-planning/api";
import { listCarriers } from "@/features/shipping/carrier-api";
import { useActiveCarriers } from "@/features/shipping/queries";
import { listVehicleTypeOptions } from "@/features/shipping/vehicle-type-options";
import { api } from "@/lib/api/client";

import { fetchProducerDirectory } from "./producer-options";

// Pickers keep a fixed alphabetical order; the list screens rely on the BE default (SORT-DM-0303).
const emptyPage = {
  items: [],
  page: 0,
  size: 200,
  totalElements: 0,
  totalPages: 0,
  hasNext: false,
  hasPrevious: false,
};

function sentParams(get: ReturnType<typeof vi.spyOn>) {
  return (get.mock.calls[0]?.[1] as { params: Record<string, unknown> }).params;
}

describe("picker requests send an explicit sort", () => {
  afterEach(() => vi.restoreAllMocks());

  it("producers directory → name,asc", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: emptyPage });
    await fetchProducerDirectory();
    expect(get.mock.calls[0]?.[0]).toBe("/producers");
    expect(sentParams(get).sort).toBe("name,asc");
  });

  it("shipping vehicle-type options → name,asc", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: emptyPage });
    await listVehicleTypeOptions();
    expect(get.mock.calls[0]?.[0]).toBe("/fulfillment/vehicle-types");
    expect(sentParams(get).sort).toBe("name,asc");
  });

  it("load-planning active vehicle types → name,asc", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: emptyPage });
    await listActiveVehicleTypes();
    expect(get.mock.calls[0]?.[0]).toBe("/fulfillment/vehicle-types");
    expect(sentParams(get)).toMatchObject({ status: "ACTIVE", sort: "name,asc" });
  });

  it("carriers: explicit sort is forwarded, none is sent otherwise", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: emptyPage });
    await listCarriers({ status: "ACTIVE", sort: "name,asc" });
    expect(sentParams(get).sort).toBe("name,asc");
    get.mockClear();
    await listCarriers({});
    expect(sentParams(get).sort).toBeUndefined();
  });

  it("useActiveCarriers → status=ACTIVE and name,asc", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: emptyPage });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);
    renderHook(() => useActiveCarriers({}), { wrapper });
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(sentParams(get)).toMatchObject({ status: "ACTIVE", sort: "name,asc" });
  });
});
