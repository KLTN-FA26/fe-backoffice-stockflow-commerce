import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QUICK_QUOTE_PARAM } from "@/constants/chat-projects";

import { QuoteCreate } from "..";
import { CUSTOMER, CUSTOMER_ID, SKU } from "../__fixtures__/quote-ds02";
import { PROJECT_ID, projectRoutes } from "./project-picker";
import { mockApi, renderScreen } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () =>
    new URLSearchParams({
      [QUICK_QUOTE_PARAM]: JSON.stringify({
        customerId: CUSTOMER_ID,
        projectId: PROJECT_ID,
        lines: [{ sku: SKU, cartons: 12 }],
      }),
    }),
}));
afterEach(() => vi.restoreAllMocks());
describe("existing quote form from chat", () => {
  it("prefills customer, project, SKU and cartons without creating a quote", async () => {
    const api = mockApi("SALES_STAFF", {
      get: {
        ...projectRoutes(),
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        "/customer-skus": () => [
          {
            id: "s",
            sku: SKU,
            name: "Ly xanh",
            productId: "p",
            ownerCustomerId: CUSTOMER_ID,
            status: "ACTIVE",
            unitsPerCarton: 1000,
          },
        ],
        [`/catalog/customer-prices/${CUSTOMER_ID}/${SKU}`]: () => ({
          customerId: CUSTOMER_ID,
          sku: SKU,
          tiers: [],
          version: 0,
        }),
      },
    });
    renderScreen(<QuoteCreate />, "SALES_STAFF");
    expect(await screen.findByRole("textbox", { name: "Số thùng dòng 1" })).toHaveValue("12");
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Dự án thiết kế" })).toHaveValue(
        "Ly logo xanh 2026",
      ),
    );
    // Only read-only asks may go out (the warehouse hints are a POST that saves nothing); no quote is created.
    const posted = vi.mocked(api.post).mock.calls.map(([url]) => String(url));
    expect(posted.filter((url) => url !== "/quotes/warehouse-availability")).toEqual([]);
  });
});
