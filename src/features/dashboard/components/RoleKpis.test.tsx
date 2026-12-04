import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { ROLE_DASHBOARD_LABELS as L } from "@/constants/dashboard";
import { UI_LABELS } from "@/constants/labels";

import { addDays, todayIso } from "@/lib/date-range";

import {
  countPage,
  dashboardEndpoint,
  dashboardPermissions,
  renderDashboard,
  signInDashboardActor,
} from "../test-support";
import { expiringQuotesParams } from "../role-api";
import { RoleKpis } from "./RoleKpis";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => signInDashboardActor());
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

const tile = (label: string) => screen.getByText(label).closest("a") as HTMLElement;

describe("Việc của bạn — bảng điều khiển theo vai trò (L-12)", () => {
  it("Sale: yêu cầu báo giá mới (dự án OPEN), báo giá sắp hết hạn, chat chưa đọc", async () => {
    const seen: URLSearchParams[] = [];
    const quoteParams: URLSearchParams[] = [];
    server.use(
      dashboardPermissions([
        "design-quote-requests:READ",
        "sales-quotes:READ",
        "chat-conversations:READ",
        // Sale đọc được đợt nhưng không lập phiếu thu → không có ô của Kế toán
        "payment-installments:READ",
      ]),
      // Chỉ còn yêu cầu theo dự án (BE PR #560): không còn lệnh đếm yêu cầu từng bản (gọi lạ là lỗi, onUnhandledRequest)
      http.get(dashboardEndpoint("/design-project-quote-requests"), ({ request }) => {
        seen.push(new URL(request.url).searchParams);
        return countPage(2);
      }),
      http.get(dashboardEndpoint("/quotes"), ({ request }) => {
        quoteParams.push(new URL(request.url).searchParams);
        return countPage(2);
      }),
    );
    renderDashboard(<RoleKpis unreadChats={4} />);
    await waitFor(() =>
      expect(within(tile(L.newQuoteRequests)).getByText("2")).toBeInTheDocument(),
    );
    expect(seen[0]?.get("status")).toBe("OPEN");
    expect(tile(L.newQuoteRequests)).toHaveAttribute(
      "href",
      "/admin/design-project-quote-requests",
    );
    await waitFor(() => expect(within(tile(L.expiringQuotes)).getByText("2")).toBeInTheDocument());
    // Q-1: BE đếm SENT hết hiệu lực tới hôm nay + 3 (giờ Việt Nam); link mang đúng tham số đó
    const validUntilTo = addDays(todayIso(), 3);
    expect(quoteParams[0]?.get("status")).toBe("SENT");
    expect(quoteParams[0]?.get("validUntilTo")).toBe(validUntilTo);
    expect(quoteParams[0]?.get("size")).toBe("1");
    expect(tile(L.expiringQuotes)).toHaveAttribute(
      "href",
      `/admin/quotes?status=SENT&validUntilTo=${validUntilTo}`,
    );
    expect(within(tile(L.unreadChats)).getByText("4")).toBeInTheDocument();
    expect(screen.queryByText(L.installmentsOwing)).not.toBeInTheDocument();
  });

  it("Kế toán: đợt đến hạn chưa thu (owing=true) và quá hạn (overdue=true), dẫn tới danh sách đã lọc", async () => {
    const seen: URLSearchParams[] = [];
    server.use(
      dashboardPermissions(["payment-installments:READ", "payment-receipts:CREATE"]),
      http.get(dashboardEndpoint("/installments"), ({ request }) => {
        const params = new URL(request.url).searchParams;
        seen.push(params);
        return countPage(params.get("overdue") === "true" ? 2 : 9);
      }),
    );
    renderDashboard(<RoleKpis />);
    await waitFor(() =>
      expect(within(tile(L.installmentsOwing)).getByText("9")).toBeInTheDocument(),
    );
    expect(within(tile(L.installmentsOverdue)).getByText("2")).toBeInTheDocument();
    expect(tile(L.installmentsOwing)).toHaveAttribute(
      "href",
      "/admin/payment/installments?owing=true",
    );
    expect(tile(L.installmentsOverdue)).toHaveAttribute(
      "href",
      "/admin/payment/installments?owing=true&overdue=true",
    );
    expect(seen.every((params) => params.get("owing") === "true")).toBe(true);
    expect(screen.queryByText(L.newQuoteRequests)).not.toBeInTheDocument();
  });

  it("FLOW-1: Kế toán (duyệt công nợ) thấy số đơn chờ duyệt công nợ, dẫn tới hàng đợi", async () => {
    const seen: URLSearchParams[] = [];
    server.use(
      dashboardPermissions(["sales-order-credit-holds:READ", "sales-order-credit-holds:APPROVE"]),
      http.get(dashboardEndpoint("/orders/credit-holds"), ({ request }) => {
        seen.push(new URL(request.url).searchParams);
        return countPage(3);
      }),
    );
    renderDashboard(<RoleKpis />);
    await waitFor(() => expect(within(tile(L.creditHolds)).getByText("3")).toBeInTheDocument());
    expect(tile(L.creditHolds)).toHaveAttribute("href", "/admin/orders/credit-holds");
    // The tile is named like the queue page it opens.
    expect(L.creditHolds).toBe(UI_LABELS.order.creditHoldsTitle);
    expect(seen[0]?.get("size")).toBe("1");
  });

  it("FLOW-1: chỉ xem hàng đợi (READ, không APPROVE) → không có ô đơn chờ duyệt", async () => {
    server.use(dashboardPermissions(["sales-order-credit-holds:READ", "sales-quotes:READ"]));
    server.use(http.get(dashboardEndpoint("/quotes"), () => countPage(0)));
    renderDashboard(<RoleKpis />);
    expect(await screen.findByText(L.expiringQuotes)).toBeInTheDocument();
    expect(screen.queryByText(L.creditHolds)).not.toBeInTheDocument();
  });

  it("không quyền nào → không hiện hàng 'Việc của bạn'", async () => {
    server.use(dashboardPermissions([]));
    renderDashboard(<RoleKpis />);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText(L.title)).not.toBeInTheDocument();
  });

  it("mốc sắp hết hạn là ngày làm việc Việt Nam + 3 (không theo múi giờ trình duyệt)", () => {
    expect(expiringQuotesParams(3, "2026-11-29")).toEqual({
      status: "SENT",
      validUntilTo: "2026-12-02",
    });
    // 23:30 UTC ngày 29 = 06:30 ngày 30 ở Việt Nam
    expect(todayIso(new Date("2026-11-29T23:30:00Z"))).toBe("2026-11-30");
  });
});
