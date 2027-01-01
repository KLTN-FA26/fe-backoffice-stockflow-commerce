/**
 * The Sales Manager's figures (owner, 25/12/2026): four tiles, each with its own right, its own call and its own way in.
 * Rebuilding the numbers, the period on the address and the old `salesFrom` / `salesTo` links keep working as before.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  MARGIN_REPORT_PERMISSIONS,
  REPORTING_FINANCE_PERMISSIONS,
  SALES_CONTRACT_PERMISSIONS,
} from "@/constants";
import { MANAGER_HOME_LABELS as L } from "@/constants/labels-manager-home";
import {
  REPORTING_LABELS,
  REPORTING_READ_PERMISSION,
  REPORTING_REBUILD_PERMISSION,
} from "@/constants/reporting";

import { summary as marginSummary } from "@/features/margin-report/__tests__/fixtures";
import { OVERVIEW } from "@/features/reporting/__tests__/finance-fixtures";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { ManagerFigures } from "./ManagerFigures";

import type { PermissionCode } from "@/lib/auth";
import type { RouteTable } from "@/test/api-screen";

// The chart is for the browser: jsdom gives it no size
vi.mock("next/dynamic", () => ({
  default: () => {
    const Stub = () => <div data-testid="chart" />;
    return Stub;
  },
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
vi.mock("@/components/shared/Toast", () => ({ toast }));

// A day in the last month of a quarter: in its first month "Tháng này" and "Quý này" are the same dates, asked for once.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-18T03:00:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const SUMMARY = {
  from: "2026-12-01",
  to: "2026-12-18",
  previousFrom: "2026-11-13",
  previousTo: "2026-11-30",
  currency: "VND",
  current: { ordersCount: 4, revenue: 145_300_000, averageOrderValue: 36_325_000 },
  previous: { ordersCount: 3, revenue: 120_000_000, averageOrderValue: 40_000_000 },
  ordersChangePercent: 33.3,
  revenueChangePercent: 21.1,
};
const DAILY = [{ day: "2026-12-01", ordersCount: 4, revenue: 145_300_000, currency: "VND" }];
const CONTRACTS = { byStatus: { SENT: 5, SIGNED: 40 }, overdueToSign: 2 };

const ALL: PermissionCode[] = [
  REPORTING_READ_PERMISSION,
  MARGIN_REPORT_PERMISSIONS.read,
  MARGIN_REPORT_PERMISSIONS.viewPage,
  REPORTING_FINANCE_PERMISSIONS.read,
  REPORTING_FINANCE_PERMISSIONS.viewPage,
  SALES_CONTRACT_PERMISSIONS.read,
];

function open(extra: PermissionCode[], search = "", get: RouteTable = {}) {
  const api = mockApi(
    "CUSTOMER",
    {
      get: {
        "/reports/summary": () => SUMMARY,
        "/reports/sales-daily": () => DAILY,
        "/reports/margins/summary": () => marginSummary("ORDERS"),
        "/reports/finance/overview": () => OVERVIEW,
        "/sales-contracts/summary": () => CONTRACTS,
        ...get,
      },
      post: {
        "/reports/rebuild": () => ({
          from: "2026-12-01",
          to: "2026-12-18",
          days: 18,
          ordersSeen: 5,
          ordersCounted: 4,
        }),
      },
    },
    { extra },
  );
  renderScreen(<ManagerFigures />, "CUSTOMER", search);
  /** What each call to `url` asked for. */
  const asked = (url: string) =>
    api.get.mock.calls
      .filter(([target]) => target === url)
      .map(([, config]) => {
        const params = (config as { params?: unknown } | undefined)?.params;
        return params instanceof URLSearchParams ? Object.fromEntries(params) : params;
      });
  return { api, asked };
}

const region = () => screen.findByRole("region", { name: L.title });
const MONTH = { from: "2026-12-01", to: "2026-12-18" };

describe("ManagerFigures: four figures, each opening its own rows", () => {
  it("shows the four figures of this month with their basis, and leads to the rows behind each", async () => {
    const { asked } = open(ALL);
    const block = await region();

    const revenue = await within(block).findByRole("link", {
      name: /^Doanh thu theo đơn: 145\.300\.000\s₫, \+21,1% so với kỳ trước, 13\/11\/2026 đến 30\/11\/2026, 4 đơn, trung bình 36,3 triệu$/,
    });
    expect(revenue).toHaveAttribute("href", "/admin/reports/finance#sales");

    const margin = await within(block).findByRole("link", {
      name: /^Biên đơn đã chốt: 20\.000\s₫, Cộng 5,56% trên vốn$/,
    });
    expect(margin).toHaveAttribute(
      "href",
      `/admin/reports/margins?basis=ORDERS&from=${MONTH.from}&to=${MONTH.to}`,
    );

    const overdue = await within(block).findByRole("link", {
      name: /^Công nợ quá hạn: 85\.700\.000\s₫, 5 khoản của 3 khách$/,
    });
    expect(overdue.getAttribute("href")).toMatch(/OVERDUE_RECEIVABLE/);

    const contracts = await within(block).findByRole("link", {
      name: "Hợp đồng chờ khách ký: 5, 2 quá hạn ký",
    });
    expect(contracts).toHaveAttribute("href", "/admin/sales/contracts?status=SENT");

    expect(asked("/reports/summary")).toEqual([MONTH]);
    expect(asked("/reports/margins/summary")).toEqual([{ basis: "ORDERS", ...MONTH }]);
    expect(within(block).getByTestId("chart")).toBeInTheDocument();
  });

  it("keeps the period on the address: another one reads revenue and margin again, never the debt or the contracts", async () => {
    const { asked } = open(ALL);
    const block = await region();
    await within(block).findByRole("link", { name: /^Công nợ quá hạn/ });
    await userEvent.click(within(block).getByRole("radio", { name: "Quý này" }));
    await waitFor(() => expect(asked("/reports/summary")).toHaveLength(2));
    await waitFor(() => expect(asked("/reports/margins/summary")).toHaveLength(2));
    expect(await within(block).findByRole("link", { name: /^Doanh thu theo đơn/ })).toHaveAttribute(
      "href",
      "/admin/reports/finance?period=quarter#sales",
    );
    expect(asked("/reports/finance/overview")).toHaveLength(1);
    expect(asked("/sales-contracts/summary")).toHaveLength(1);
  });

  it("opens an old link that carries dates only on those dates", async () => {
    const { asked } = open(ALL, "?salesFrom=2026-10-01&salesTo=2026-10-07");
    const block = await region();
    expect(await within(block).findByRole("link", { name: /^Doanh thu theo đơn/ })).toHaveAttribute(
      "href",
      "/admin/reports/finance?period=custom&from=2026-10-01&to=2026-10-07#sales",
    );
    expect(asked("/reports/summary")).toEqual([{ from: "2026-10-01", to: "2026-10-07" }]);
  });

  it("with dates that make no period: says so, asks for nothing by period, keeps the other figures", async () => {
    const { asked } = open(ALL, "?salesFrom=2026-10-09&salesTo=2026-10-01");
    const block = await region();
    expect(await within(block).findByRole("alert")).toBeInTheDocument();
    expect(await within(block).findByRole("link", { name: /^Công nợ quá hạn/ })).toBeVisible();
    expect(within(block).queryByText(L.revenue)).toBeNull();
    expect(asked("/reports/summary")).toHaveLength(0);
    expect(asked("/reports/margins/summary")).toHaveLength(0);
  });
});

describe("ManagerFigures: rights (UI only, the server checks again)", () => {
  it("draws nothing and asks for nothing without the right to any figure", async () => {
    const { api } = open([]);
    const asked = () => api.get.mock.calls.map(([url]) => url);
    await waitFor(() => expect(asked()).toContain("/identity/me/permissions"));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("region", { name: L.title })).toBeNull();
    expect(new Set(asked())).toEqual(new Set(["/identity/me/permissions"]));
  });

  it("leaves out the figures the viewer may not read", async () => {
    const { asked } = open([REPORTING_READ_PERMISSION]);
    const block = await region();
    expect(await within(block).findByText("145,3 triệu")).toBeInTheDocument();
    for (const label of [L.margin, "Công nợ quá hạn", "Hợp đồng chờ khách ký"])
      expect(within(block).queryByText(label)).toBeNull();
    expect(asked("/reports/margins/summary")).toHaveLength(0);
    expect(asked("/reports/finance/overview")).toHaveLength(0);
    expect(asked("/sales-contracts/summary")).toHaveLength(0);
  });

  it("shows a figure as plain text when its page is closed to the viewer", async () => {
    open([
      REPORTING_READ_PERMISSION,
      MARGIN_REPORT_PERMISSIONS.read,
      REPORTING_FINANCE_PERMISSIONS.read,
    ]);
    const block = await region();
    expect(await within(block).findByText("145,3 triệu")).toBeInTheDocument();
    expect(await within(block).findByText("85,7 triệu")).toBeInTheDocument();
    expect(await within(block).findByText("Cộng 5,56% trên vốn")).toBeInTheDocument();
    expect(within(block).queryByRole("link")).toBeNull();
  });

  it("rebuilds only with the right to, after asking, for the period on screen", async () => {
    const first = open([REPORTING_READ_PERMISSION]);
    await region();
    expect(screen.queryByRole("button", { name: REPORTING_LABELS.rebuild })).toBeNull();
    first.api.get.mockRestore();
    document.body.innerHTML = "";

    const { api } = open(
      [REPORTING_READ_PERMISSION, REPORTING_REBUILD_PERMISSION],
      "?salesFrom=2026-12-01&salesTo=2026-12-18",
    );
    await userEvent.click(await screen.findByRole("button", { name: REPORTING_LABELS.rebuild }));
    expect(api.post).not.toHaveBeenCalled();
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(
      within(dialog).getByRole("button", { name: REPORTING_LABELS.rebuildConfirm }),
    );
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(REPORTING_LABELS.rebuildDone(18, 4, 5)),
    );
    expect(api.post.mock.calls[0]?.[0]).toBe("/reports/rebuild");
  });
});

describe("ManagerFigures: a figure that did not arrive", () => {
  it("fails alone, never as a 0, and loads again on demand", async () => {
    let calls = 0;
    open(ALL, "", {
      "/reports/margins/summary": () => {
        calls += 1;
        if (calls === 1) throw apiError(500, "INTERNAL_ERROR");
        return marginSummary("ORDERS");
      },
    });
    const block = await region();
    const alert = await within(block).findByRole("alert");
    expect(alert).toHaveTextContent(L.margin);
    expect(alert).toHaveTextContent(L.loadError);
    expect(await within(block).findByRole("link", { name: /^Công nợ quá hạn/ })).toBeVisible();
    await userEvent.click(within(alert).getByRole("button", { name: `Thử lại: ${L.margin}` }));
    expect(await within(block).findByRole("link", { name: /^Biên đơn đã chốt/ })).toBeVisible();
  });

  it("leaves the contracts out where the server has no such count", async () => {
    open(ALL, "", {
      "/sales-contracts/summary": () => {
        throw apiError(404, "NOT_FOUND");
      },
    });
    const block = await region();
    expect(await within(block).findByRole("link", { name: /^Doanh thu theo đơn/ })).toBeVisible();
    await waitFor(() => expect(block.querySelector("[aria-busy]")).toBeNull());
    expect(within(block).queryByText("Hợp đồng chờ khách ký")).toBeNull();
  });

  it("a period without orders says so instead of an average", async () => {
    open([REPORTING_READ_PERMISSION], "", {
      "/reports/summary": () => ({
        ...SUMMARY,
        current: { ordersCount: 0, revenue: 0, averageOrderValue: 0 },
        revenueChangePercent: -100,
      }),
      "/reports/sales-daily": () => [],
    });
    const block = await region();
    expect(await within(block).findByText(L.noOrders)).toBeInTheDocument();
    expect(within(block).getByText("0 ₫")).toBeInTheDocument();
    expect(within(block).queryByTestId("chart")).toBeNull();
  });
});
