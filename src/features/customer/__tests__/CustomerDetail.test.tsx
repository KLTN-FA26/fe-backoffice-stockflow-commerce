import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { CustomerDetail } from "../components/CustomerDetail";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const pending = {
  customerId: "c-1",
  userId: "u-1",
  fullName: "Công ty Bao Bì Xanh",
  email: "mua@xanh.example.com",
  status: "PENDING_ACTIVATION",
  version: 0,
  createdAt: "2026-10-14T02:00:00Z",
};

function routes(customer: Record<string, unknown>) {
  return {
    get: {
      "/customers/c-1": () => customer,
      "/customers/c-1/status-history": () => [
        { toStatus: customer.status, changedAt: "2026-10-14T02:00:00Z" },
      ],
      "/customers/c-1/portal-invitation": () => ({
        customerId: "c-1",
        state: "PENDING",
        issuedAt: "2026-10-14T02:00:00Z",
        expiresAt: "2026-10-17T02:00:00Z",
        delivery: "FAILED",
      }),
      "/customers/c-1/credit-profile": () => ({
        customerId: "c-1",
        configured: true,
        creditLimit: 50_000_000,
        creditTermDays: 30,
        currency: "VND",
        version: 0,
      }),
    },
  };
}

afterEach(() => vi.restoreAllMocks());

describe("CustomerDetail — action gating by real role permissions", () => {
  it("SALES_STAFF: edit + create quote, read-only payment terms, no status change", async () => {
    mockApi("SALES_STAFF", routes({ ...pending, status: "ACTIVE" }));
    renderScreen(<CustomerDetail id="c-1" />, "SALES_STAFF");
    expect(await screen.findByRole("heading", { name: "Công ty Bao Bì Xanh" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Xin giá/ })).toHaveAttribute(
      "href",
      "/admin/sales/pricing-requests/new?customerId=c-1",
    );
    // Một nút chính "Xin giá"; "Sửa" trong menu "▾". Không có quyền đổi trạng thái thì không có "Tạm khoá"
    await userEvent.click(screen.getByRole("button", { name: "Thao tác khác với khách hàng" }));
    expect(await screen.findByRole("button", { name: "Sửa" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tạm khoá" })).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("tab", { name: "Tiền" }));
    expect(await screen.findByText("30 ngày")).toBeInTheDocument();
  });

  it("SALES_STAFF on a pending customer sees the honest FAILED delivery and can resend", async () => {
    const api = mockApi("SALES_STAFF", {
      ...routes(pending),
      post: {
        "/customers/c-1/portal-invitation": () => ({
          customer: pending,
          invitation: {
            issuedAt: "2026-10-14T03:00:00Z",
            expiresAt: "2026-10-17T03:00:00Z",
            delivery: "SENT",
          },
        }),
      },
    });
    renderScreen(<CustomerDetail id="c-1" />, "SALES_STAFF");
    // Khách chờ kích hoạt: tab "Hồ sơ" mở sẵn, lời mời portal đứng đầu (việc tiếp theo)
    expect(await screen.findByRole("tab", { name: "Hồ sơ" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(await screen.findByText("Gửi email thất bại")).toBeInTheDocument();
    expect(screen.getByText(/Email chưa tới được khách/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Xin giá/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Gửi lại lời mời/ }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/customers/c-1/portal-invitation"));
  });

  it("ECOMMERCE_ADMIN: may suspend/close an active customer, cannot create quotes", async () => {
    mockApi("ECOMMERCE_ADMIN", routes({ ...pending, status: "ACTIVE" }));
    renderScreen(<CustomerDetail id="c-1" />, "ECOMMERCE_ADMIN");
    // Bước phá huỷ gom vào menu của header đối tượng, nút chính là "Sửa"
    await userEvent.click(
      await screen.findByRole("button", { name: "Thao tác khác với khách hàng" }),
    );
    expect(await screen.findByRole("button", { name: "Tạm khoá" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đóng tài khoản" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Xin giá/ })).not.toBeInTheDocument();
    // Không đọc được hạn mức công nợ → không có tab "Tiền", không có dòng công nợ ở đầu trang
    expect(screen.queryByRole("tab", { name: "Tiền" })).toBeNull();
    expect(screen.queryByText("Dư nợ tính hạn mức")).toBeNull();
  });

  it("ORDER_COORDINATOR (no customer permission) is denied without fetching the customer", async () => {
    const api = mockApi("ORDER_COORDINATOR", routes(pending));
    renderScreen(<CustomerDetail id="c-1" />, "ORDER_COORDINATOR");
    expect(await screen.findByText("Không có quyền truy cập")).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalledWith("/customers/c-1", expect.anything());
  });

  it("bo-30: tab Báo giá liệt kê báo giá của khách (lọc customerId), link tới từng báo giá", async () => {
    const quote = {
      id: "q-1",
      quoteNumber: "QT-20261124-7022",
      customerId: "c-1",
      status: "SENT",
      revision: 2,
      validUntil: "2026-12-01T00:00:00Z",
      createdAt: "2026-11-24T02:00:00Z",
      version: 1,
      total: 16_446_780,
      priceReviewPending: false,
    };
    const base = routes({ ...pending, status: "ACTIVE" });
    const api = mockApi("SALES_STAFF", {
      get: { ...base.get, "/quotes": () => bePage([quote]) },
    });
    renderScreen(<CustomerDetail id="c-1" />, "SALES_STAFF", "?tab=quotes");
    expect(await screen.findByRole("link", { name: /QT-20261124-7022/ })).toHaveAttribute(
      "href",
      "/admin/quotes/q-1",
    );
    expect(screen.getByText("Đã gửi")).toBeInTheDocument();
    const quoteCall = api.get.mock.calls.find((c) => c[0] === "/quotes");
    expect((quoteCall?.[1] as { params: URLSearchParams }).params.get("customerId")).toBe("c-1");
  });

  it("bo-30: không có quyền đọc báo giá / đơn → không có tab đó", async () => {
    mockApi("ECOMMERCE_ADMIN", routes({ ...pending, status: "ACTIVE" }));
    renderScreen(<CustomerDetail id="c-1" />, "ECOMMERCE_ADMIN");
    expect(await screen.findByRole("tab", { name: "Hồ sơ" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Báo giá" })).toBeNull();
    expect(screen.queryByRole("tab", { name: "Đơn hàng" })).toBeNull();
  });
});
