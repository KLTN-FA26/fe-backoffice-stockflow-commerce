/**
 * Trang khách: tab chứng từ của feature khác lọc theo khách (HOP-DONG-API-B §B5) — dự án, yêu cầu báo giá, yêu cầu xin
 * giá, hợp đồng. Tab chỉ hiện với quyền đọc của chính danh sách; mỗi bảng gửi `customerId`, chỉ đọc, dòng mở trang riêng.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { CustomerDetailWithCredits } from "./CustomerDetailWithCredits";

import type { RouteTable } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

afterEach(() => vi.restoreAllMocks());

const customer = {
  customerId: "c-1",
  userId: "u-1",
  fullName: "Công ty Bao Bì Xanh",
  email: "mua@xanh.example.com",
  status: "ACTIVE",
  version: 0,
  createdAt: "2026-10-14T02:00:00Z",
};

const base: RouteTable = {
  "/customers/c-1": () => customer,
  "/customers/c-1/contacts": () => [],
  "/customers/c-1/status-history": () => [],
  "/customers/c-1/legal-profile": () => null,
  "/customers/c-1/credit-profile": () => ({ customerId: "c-1", configured: false, version: 0 }),
};

const tabNames = () => screen.getAllByRole("tab").map((tab) => tab.textContent);

describe("trang khách — tab chứng từ theo khách (B5)", () => {
  it("Sale (có đủ quyền đọc) thấy Dự án, Yêu cầu báo giá, Yêu cầu xin giá, Hợp đồng theo luồng bán", async () => {
    mockApi("SALES_STAFF", { get: base }, { extra: ["sales-contracts:READ"] });
    renderScreen(<CustomerDetailWithCredits id="c-1" />, "SALES_STAFF");
    await screen.findByRole("heading", { name: customer.fullName });
    const names = tabNames();
    const order = [
      "Dự án",
      "Yêu cầu báo giá",
      "Yêu cầu xin giá",
      "Báo giá",
      "Hợp đồng",
      "Đơn hàng",
    ];
    expect(order.map((name) => names.indexOf(name))).toEqual(
      [...order.map((name) => names.indexOf(name))].sort((a, b) => a - b),
    );
    for (const name of order) expect(names).toContain(name);
  });

  it("Kế toán (không đọc yêu cầu báo giá / hợp đồng): chỉ thêm tab Yêu cầu xin giá", async () => {
    mockApi("ACCOUNTANT", { get: base });
    renderScreen(<CustomerDetailWithCredits id="c-1" />, "ACCOUNTANT");
    await screen.findByRole("heading", { name: customer.fullName });
    const names = tabNames();
    expect(names).toContain("Yêu cầu xin giá");
    expect(names).not.toContain("Dự án");
    expect(names).not.toContain("Yêu cầu báo giá");
    expect(names).not.toContain("Hợp đồng");
  });

  it("Dự án: danh sách của khách, dòng mở các yêu cầu báo giá của dự án", async () => {
    mockApi("SALES_STAFF", {
      get: {
        ...base,
        "/customers/c-1/design-projects": () => [
          {
            id: "p-1",
            name: "Quán A",
            status: "ACTIVE",
            defaultProject: true,
            approvedDesigns: [],
          },
        ],
      },
    });
    renderScreen(<CustomerDetailWithCredits id="c-1" />, "SALES_STAFF", "?tab=projects");
    const link = await screen.findByRole("link", { name: "Quán A" });
    expect(link).toHaveAttribute(
      "href",
      "/admin/design-project-quote-requests?customerId=c-1&projectId=p-1",
    );
    expect(screen.getByText("Mặc định")).toBeInTheDocument();
    expect(screen.getByText("Đang dùng")).toBeInTheDocument();
  });

  it("Yêu cầu xin giá: gửi customerId, không cột khách, dòng mở trang yêu cầu", async () => {
    const api = mockApi("SALES_STAFF", {
      get: {
        ...base,
        "/pricing-requests": () =>
          bePage([
            {
              id: "pr-1",
              requestNumber: "YCG-0001",
              revisionNo: 1,
              status: "AWAITING_ROUTE",
              source: "QUOTE_REQUEST",
              customerId: "c-1",
              customerName: customer.fullName,
              customerCode: "KH-1",
              batchCount: 1,
              lineCount: 1,
              totalCartons: 40,
              deliveryLabel: "12 Lê Lợi",
              dueAt: "2026-12-22T03:00:00Z",
              overdue: false,
              confirmedAt: "2026-12-21T03:00:00Z",
              confirmedBy: { id: "u-1", name: "Sale A" },
              version: 0,
              quoteId: null,
              quoteNumber: null,
              quoteStatus: null,
              costValidUntil: null,
              costsReused: false,
            },
          ]),
      },
    });
    renderScreen(<CustomerDetailWithCredits id="c-1" />, "SALES_STAFF", "?tab=pricing-requests");
    const link = await screen.findByRole("link", { name: "YCG-0001" });
    expect(link).toHaveAttribute("href", "/admin/sales/pricing-requests/pr-1");
    const call = api.get.mock.calls.find(([url]) => url === "/pricing-requests");
    expect(String((call?.[1] as { params: URLSearchParams }).params)).toContain("customerId=c-1");
    expect(screen.queryByRole("columnheader", { name: "Khách hàng" })).toBeNull();
  });

  it("Yêu cầu báo giá: gửi customerId, chỉ đọc (không có 'Đóng yêu cầu'), có lối mở hộp yêu cầu đã lọc", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { ...base, "/design-project-quote-requests": () => bePage([]) },
    });
    renderScreen(<CustomerDetailWithCredits id="c-1" />, "SALES_STAFF", "?tab=quote-requests");
    expect(await screen.findByText("Khách chưa có yêu cầu báo giá")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở danh sách yêu cầu của khách" })).toHaveAttribute(
      "href",
      "/admin/design-project-quote-requests?customerId=c-1",
    );
    const call = api.get.mock.calls.find(([url]) => url === "/design-project-quote-requests");
    expect((call?.[1] as { params: Record<string, unknown> }).params).toMatchObject({
      customerId: "c-1",
    });
  });

  it("Hợp đồng: gửi customerId; cột của danh sách hợp đồng, bỏ cột khách", async () => {
    const api = mockApi(
      "SALES_STAFF",
      {
        get: {
          ...base,
          "/sales-contracts": () =>
            bePage([
              {
                orderId: "o-1",
                contractId: "k-1",
                contractNumber: "HD-0001",
                orderNumber: "SO-0001",
                customerId: "c-1",
                customerName: customer.fullName,
                status: "SENT",
              },
            ]),
        },
      },
      { extra: ["sales-contracts:READ"] },
    );
    renderScreen(<CustomerDetailWithCredits id="c-1" />, "SALES_STAFF", "?tab=contracts");
    const link = await screen.findByRole("link", { name: "HD-0001" });
    expect(link).toHaveAttribute("href", "/admin/orders/o-1#contract");
    await waitFor(() => {
      const call = api.get.mock.calls.find(([url]) => url === "/sales-contracts");
      expect(String((call?.[1] as { params: URLSearchParams }).params)).toContain("customerId=c-1");
    });
    const table = screen.getByRole("table");
    expect(within(table).queryByRole("columnheader", { name: /Khách hàng/ })).toBeNull();
  });
});
