/**
 * Trang khách ghép danh sách của feature khác lọc theo khách (HOP-DONG-API-B §B5): đơn, hợp đồng, yêu cầu báo giá, yêu cầu
 * xin giá, đợt còn nợ. Mỗi phần chỉ hiện với quyền đọc của chính danh sách; mỗi bảng gửi `customerId`, chỉ đọc, dòng mở
 * trang riêng.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CUSTOMER_HISTORY_PERMISSIONS } from "@/constants";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";
import { apiOrder } from "@/features/order/__fixtures__/order";
import { installmentJson } from "@/features/payment/__fixtures__/screen";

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
  it("Sale: bảy tab, việc đang chạy trước, hồ sơ sau cùng; mở ra là tab Đơn hàng", async () => {
    mockApi(
      "SALES_STAFF",
      { get: base },
      { extra: ["sales-contracts:READ", CUSTOMER_HISTORY_PERMISSIONS.read] },
    );
    renderScreen(<CustomerDetailWithCredits id="c-1" />, "SALES_STAFF");
    await screen.findByRole("heading", { name: customer.fullName });
    expect(tabNames()).toEqual([
      "Đơn hàng",
      "Hợp đồng",
      "Báo giá",
      "Xin giá",
      "Tiền",
      "Lịch sử bán",
      "Hồ sơ",
    ]);
    expect(screen.getByRole("tab", { name: "Đơn hàng" })).toHaveAttribute("aria-selected", "true");
  });

  it("Kế toán (không đọc yêu cầu của khách / hợp đồng): tab Xin giá chỉ có yêu cầu xin giá", async () => {
    mockApi("ACCOUNTANT", { get: { ...base, "/pricing-requests": () => bePage([]) } });
    renderScreen(<CustomerDetailWithCredits id="c-1" />, "ACCOUNTANT", "?tab=requests");
    expect(await screen.findByText("Khách chưa có yêu cầu xin giá")).toBeInTheDocument();
    expect(tabNames()).not.toContain("Hợp đồng");
    expect(screen.queryByText("Khách xin báo giá")).toBeNull();
    expect(screen.queryByText("Dự án")).toBeNull();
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
    expect(screen.queryByRole("button", { name: /Đóng yêu cầu/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Xem tất cả" })).toHaveAttribute(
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

  it("Đơn hàng: gửi customerId; cột của danh sách đơn, bỏ cột khách; có lối mở danh sách đã lọc", async () => {
    const id = "bbbbbbbb-0000-4000-8000-000000000001";
    const api = mockApi("SALES_STAFF", {
      get: {
        [`/customers/${id}`]: () => ({ ...customer, customerId: id }),
        "/orders": () =>
          bePage([
            {
              ...apiOrder,
              orderId: "o-1",
              orderNumber: "SO-20261126-000001",
              customerId: id,
              customerName: customer.fullName,
            },
          ]),
      },
    });
    renderScreen(<CustomerDetailWithCredits id={id} />, "SALES_STAFF");
    const link = await screen.findByRole("link", { name: "SO-20261126-000001" });
    expect(link).toHaveAttribute("href", "/admin/orders/o-1");
    const call = api.get.mock.calls.find(([url]) => url === "/orders");
    const { params } = call?.[1] as { params: URLSearchParams };
    expect(String(params)).toContain(`customerId=${id}`);
    const table = link.closest("table") as HTMLElement;
    expect(within(table).queryByRole("columnheader", { name: /Khách hàng/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Mở danh sách đơn của khách" })).toHaveAttribute(
      "href",
      `/admin/orders?customer=${id}`,
    );
  });

  it("Tiền: đợt đã đến mốc mà chưa trả đủ, hạn gần nhất trước; có lối sang mọi đợt và hoá đơn của khách", async () => {
    const api = mockApi(
      "SALES_STAFF",
      { get: { ...base, "/installments": () => bePage([installmentJson()]) } },
      { extra: ["payment-installments:READ"] },
    );
    renderScreen(<CustomerDetailWithCredits id="c-1" />, "SALES_STAFF", "?tab=money");
    const block = await screen.findByText("Đợt còn nợ");
    expect(block).toBeInTheDocument();
    await waitFor(() => {
      const call = api.get.mock.calls.find(([url]) => url === "/installments");
      const params = String((call?.[1] as { params: URLSearchParams }).params);
      expect(params).toContain("customerId=c-1");
      expect(params).toContain("owing=true");
    });
    expect(await screen.findByRole("link", { name: "Mọi đợt của khách" })).toHaveAttribute(
      "href",
      expect.stringContaining("customerId=c-1"),
    );
    expect(screen.getByRole("link", { name: "Hoá đơn của khách" })).toHaveAttribute(
      "href",
      expect.stringContaining("customerId=c-1"),
    );
  });
});
