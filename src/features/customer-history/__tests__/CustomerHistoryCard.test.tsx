/**
 * The customer history card (B3.2; BE `GET /orders/customer-history/{id}` and `/margins`): shown only with
 * `sales-customer-history:READ`; costs and margins only with `sales-customer-history-margins:READ` (never asked for
 * without it); the SKU filter is the BE's `skus`; 409 CUSTOMER_OWNED_BY_OTHER_SALES and empty states.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CUSTOMER_HISTORY_PERMISSIONS } from "@/constants";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { CustomerHistoryCard } from "..";

import type { TestRole } from "@/test/api-screen";

afterEach(() => vi.restoreAllMocks());

const CUSTOMER_ID = "c0000000-0000-4000-8000-000000000001";
const SUMMARY_URL = `/orders/customer-history/${CUSTOMER_ID}`;
const MARGINS_URL = `${SUMMARY_URL}/margins`;

/** BE `CustomerHistoryResponses.Summary` as Jackson writes it (nulls dropped). */
const SUMMARY = {
  customerId: CUSTOMER_ID,
  completedOrders: 3,
  revenue12m: 125000000,
  firstOrderAt: "2026-03-02T03:00:00Z",
  latestOrderAt: "2026-11-20T03:00:00Z",
  overdueAmount: 4500000,
  hasOverdue: true,
  failedDeliveries: 1,
  returns: 0,
  skus: [
    {
      sku: "LY-XANH-12OZ",
      lastSoldUnitPrice: 1150,
      lastSoldOn: "2026-11-20",
      lastOrderNumber: "SO-20261120-000123",
    },
    { sku: "LY-HE" },
  ],
};

const MARGINS = {
  customerId: CUSTOMER_ID,
  skus: [
    {
      sku: "LY-XANH-12OZ",
      sales: [
        {
          orderNumber: "SO-20261120-000123",
          soldOn: "2026-11-20",
          unitPrice: 1150,
          costAtTheTime: 884,
          marginOnPrice: 23.13,
        },
        { orderNumber: "SO-20260302-000007", soldOn: "2026-03-02", unitPrice: 1200 },
      ],
    },
  ],
};

const READ = [CUSTOMER_HISTORY_PERMISSIONS.read];
const BOTH = [CUSTOMER_HISTORY_PERMISSIONS.read, CUSTOMER_HISTORY_PERMISSIONS.marginsRead];

function renderCard(
  role: TestRole,
  extra: readonly (typeof BOTH)[number][],
  routes: Record<string, (params: unknown) => unknown> = {},
  search = "",
) {
  const api = mockApi(
    role,
    { get: { [SUMMARY_URL]: () => SUMMARY, [MARGINS_URL]: () => MARGINS, ...routes } },
    { extra },
  );
  renderScreen(<CustomerHistoryCard customerId={CUSTOMER_ID} />, role, search);
  return api;
}

const calledUrls = (api: ReturnType<typeof mockApi>) => api.get.mock.calls.map(([url]) => url);

describe("CustomerHistoryCard — permissions", () => {
  it("without sales-customer-history:READ (Production Coordinator): nothing, nothing asked", async () => {
    const api = renderCard("PRODUCTION_COORDINATOR", []);
    await waitFor(() => expect(calledUrls(api)).toContain("/identity/me/permissions"));
    expect(screen.queryByRole("region", { name: "Lịch sử bán" })).not.toBeInTheDocument();
    expect(calledUrls(api)).not.toContain(SUMMARY_URL);
  });

  it("Sales Staff (read only): figures and last prices, no cost column and the margins never asked", async () => {
    const api = renderCard("SALES_STAFF", READ);
    const region = await screen.findByRole("region", { name: "Lịch sử bán" });
    expect(within(region).getByText("Đơn đã bán")).toBeVisible();
    expect(within(region).getByText(/125\.000\.000/)).toBeVisible();
    expect(within(region).getByText("LY-XANH-12OZ")).toBeVisible();
    expect(within(region).getByText("Chưa bán")).toBeVisible();
    // The order link: BE gives the number only → the order list searched by it
    expect(within(region).getByRole("link", { name: "SO-20261120-000123" })).toHaveAttribute(
      "href",
      "/admin/orders?q=SO-20261120-000123",
    );
    expect(screen.queryByText("Giá vốn lúc bán")).not.toBeInTheDocument();
    expect(screen.queryByText("Biên")).not.toBeInTheDocument();
    expect(calledUrls(api)).not.toContain(MARGINS_URL);
  });

  it("Accountant / Sales Manager (margins right): one table, each price beside its cost and margin", async () => {
    renderCard("SALES_MANAGER", BOTH);
    const section = await screen.findByRole("region", { name: "Giá bán gần nhất" });
    const latest = (await within(section).findByText("23,13%")).closest("tr");
    expect(latest).toHaveTextContent(/SO-20261120-000123.*1\.150.*884/);
    // A quote sent before the band was kept: no cost, no margin
    expect(within(section).getByText("Chưa lưu").closest("tr")).toHaveTextContent(
      "SO-20260302-000007",
    );
    // A SKU never sold keeps its row, and the sale is written once
    expect(within(section).getByText("Chưa bán").closest("tr")).toHaveTextContent("LY-HE");
    expect(screen.getAllByRole("table")).toHaveLength(1);
    expect(screen.getAllByText("SO-20261120-000123")).toHaveLength(1);
    expect(within(section).getByText("2 lần bán")).toBeVisible();
  });

  it("the costs cannot be read: says so, and the last prices still show", async () => {
    renderCard("SALES_MANAGER", BOTH, {
      [MARGINS_URL]: () => {
        throw apiError(500, "INTERNAL_ERROR", undefined, "x");
      },
    });
    const section = await screen.findByRole("region", { name: "Giá bán gần nhất" });
    expect(await within(section).findByRole("alert")).toBeVisible();
    expect(within(section).getByText("SO-20261120-000123")).toBeVisible();
  });
});

describe("CustomerHistoryCard — what is overdue is said once", () => {
  it("on the customer's page it stands under the name for whoever reads the credit profile, not here again", async () => {
    renderCard("SALES_STAFF", READ);
    const region = await screen.findByRole("region", { name: "Lịch sử bán" });
    expect(within(region).queryByText("Quá hạn")).toBeNull();
    expect(within(region).queryByText(/4\.500\.000/)).toBeNull();
  });

  it("someone who may not read the credit profile still finds it here", async () => {
    renderCard("ECOMMERCE_ADMIN", READ);
    const region = await screen.findByRole("region", { name: "Lịch sử bán" });
    expect(within(region).getByText(/4\.500\.000/)).toHaveClass("text-danger");
  });

  it("beside a price review or a cost sheet it is part of the card", async () => {
    mockApi("SALES_MANAGER", { get: { [SUMMARY_URL]: () => SUMMARY } }, { extra: READ });
    renderScreen(<CustomerHistoryCard customerId={CUSTOMER_ID} titled />, "SALES_MANAGER");
    expect(await screen.findByText(/4\.500\.000/)).toHaveClass("text-danger");
  });
});

describe("CustomerHistoryCard — filter, errors, empty", () => {
  it("the SKU filter in the URL is sent as the BE's repeated `skus`", async () => {
    const api = renderCard("SALES_MANAGER", BOTH, {}, "?historySku=LY-HE,LY-XANH-12OZ");
    await screen.findByRole("region", { name: "Lịch sử bán" });
    const params = api.get.mock.calls
      .filter(([url]) => url === SUMMARY_URL)
      .map(([, config]) => (config as { params: URLSearchParams }).params.getAll("skus"));
    expect(params).toContainEqual(["LY-HE", "LY-XANH-12OZ"]);
    const margins = api.get.mock.calls.find(([url]) => url === MARGINS_URL)?.[1] as {
      params: URLSearchParams;
    };
    expect(margins.params.getAll("skus")).toEqual(["LY-HE", "LY-XANH-12OZ"]);
  });

  it("409 CUSTOMER_OWNED_BY_OTHER_SALES: says who looks after the customer, with a retry", async () => {
    renderCard("SALES_STAFF", READ, {
      [SUMMARY_URL]: () => {
        throw apiError(409, "CUSTOMER_OWNED_BY_OTHER_SALES", undefined, "x", {
          salesOwnerName: "Lê Thị Hoa",
        });
      },
    });
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Lê Thị Hoa");
    expect(within(alert).getByRole("button", { name: "Thử lại" })).toBeVisible();
  });

  it("a customer never sold to: the empty state, no tables", async () => {
    renderCard("SALES_STAFF", READ, {
      [SUMMARY_URL]: () => ({
        ...SUMMARY,
        completedOrders: 0,
        revenue12m: 0,
        firstOrderAt: undefined,
        latestOrderAt: undefined,
        overdueAmount: 0,
        hasOverdue: false,
        failedDeliveries: 0,
        skus: [],
      }),
    });
    expect(await screen.findByText("Chưa bán cho khách này.")).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("CustomerHistoryCard — beside a price review or a cost sheet (survey C6)", () => {
  const skusAsked = (api: ReturnType<typeof mockApi>, url: string) =>
    api.get.mock.calls
      .filter(([called]) => called === url)
      .map(([, config]) => (config as { params: URLSearchParams }).params.getAll("skus"));

  it("asks the place's SKUs and shows its own title; margins by their own right", async () => {
    const api = mockApi(
      "SALES_MANAGER",
      { get: { [SUMMARY_URL]: () => SUMMARY, [MARGINS_URL]: () => MARGINS } },
      { extra: BOTH },
    );
    renderScreen(
      <CustomerHistoryCard customerId={CUSTOMER_ID} skus={["LY-XANH-12OZ"]} titled />,
      "SALES_MANAGER",
    );
    expect(await screen.findByRole("heading", { name: "Lịch sử khách" })).toBeVisible();
    expect(await screen.findByText("23,13%")).toBeVisible();
    expect(skusAsked(api, SUMMARY_URL)).toContainEqual(["LY-XANH-12OZ"]);
    expect(skusAsked(api, MARGINS_URL)).toContainEqual(["LY-XANH-12OZ"]);
  });

  it("on a cost sheet: the SKU's prices and costs, none of the customer's figures", async () => {
    const api = mockApi(
      "SALES_MANAGER",
      { get: { [SUMMARY_URL]: () => SUMMARY, [MARGINS_URL]: () => MARGINS } },
      { extra: BOTH },
    );
    renderScreen(
      <CustomerHistoryCard customerId={CUSTOMER_ID} skus={["LY-XANH-12OZ"]} pricesOnly />,
      "SALES_MANAGER",
    );
    expect(await screen.findByText("23,13%")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Giá bán gần nhất" })).toBeVisible();
    for (const label of ["Lịch sử khách", "Tổng quan", "Đơn đã bán", "Quá hạn", "Trả hàng"])
      expect(screen.queryByText(label)).not.toBeInTheDocument();
    expect(skusAsked(api, MARGINS_URL)).toContainEqual(["LY-XANH-12OZ"]);
  });

  it("without sales-customer-history:READ: no title, nothing asked", async () => {
    const api = mockApi("PRODUCTION_COORDINATOR", { get: { [SUMMARY_URL]: () => SUMMARY } });
    renderScreen(
      <CustomerHistoryCard customerId={CUSTOMER_ID} skus={["LY-XANH-12OZ"]} titled />,
      "PRODUCTION_COORDINATOR",
    );
    await waitFor(() => expect(calledUrls(api)).toContain("/identity/me/permissions"));
    expect(screen.queryByText("Lịch sử khách")).not.toBeInTheDocument();
    expect(calledUrls(api)).not.toContain(SUMMARY_URL);
  });
});
