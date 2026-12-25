/**
 * Dòng dưới tên khách: dư nợ, quá hạn, còn dùng được (bo-31, `GET /orders/credit-position`) — số của trang công nợ, và
 * đường sang trang đó.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { CustomerSummary } from "../components/detail/CustomerSummary";

import type { PermissionCode } from "@/lib/auth";
import type { Customer } from "../types";

const POSITION = "/orders/credit-position/c-1";
const customer: Customer = {
  customerId: "c-1",
  fullName: "Công ty Bao Bì Xanh",
  email: "mua@xanh.example.com",
  status: "ACTIVE",
  version: 0,
  createdAt: "2026-10-14T02:00:00Z",
};
const position = {
  customerId: "c-1",
  creditLimit: 50_000_000,
  creditTermDays: 30,
  exposure: 12_000_000,
  availableCredit: 38_000_000,
  currency: "VND",
  hasOverdue: true,
  overdueAmount: 7_048_620,
  oldestOverdueDueDate: "2026-11-17",
};
const CREDIT: PermissionCode[] = ["customer-credit-profiles:READ"];
const DEBT_PAGE: PermissionCode[] = ["reporting-receivables:VIEW_PAGE"];

function render(answer: () => unknown, granted: PermissionCode[] = [...CREDIT, ...DEBT_PAGE]) {
  const api = mockApi("CUSTOMER", { get: { [POSITION]: answer } }, { extra: granted });
  renderScreen(
    <CustomerSummary customer={customer} can={(code) => granted.includes(code)} />,
    "CUSTOMER",
  );
  return api;
}
const strip = () => screen.findByLabelText("Phụ trách và công nợ");

afterEach(() => vi.restoreAllMocks());

describe("Trang khách: công nợ ở đầu trang (NV-07, QL-31, KT-19)", () => {
  it("dư nợ, quá hạn (kèm hạn cũ nhất) và phần còn dùng được; dư nợ mở trang công nợ của khách", async () => {
    render(() => position);
    const line = await strip();
    const exposure = await within(line).findByRole("link", { name: /12\.000\.000/ });
    expect(exposure).toHaveAttribute("href", "/admin/payment/receivables/c-1");
    expect(within(line).getByText("Dư nợ tính hạn mức")).toBeInTheDocument();
    expect(within(line).getByText(/7\.048\.620/)).toHaveTextContent("Cũ nhất từ 17/11/2026");
    expect(within(line).getByText(/38\.000\.000/)).toBeInTheDocument();
  });

  it("không mở được trang công nợ → dư nợ là chữ thường", async () => {
    render(() => position, CREDIT);
    expect(await within(await strip()).findByText(/12\.000\.000/)).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("không quá hạn thì nói rõ; có dư nợ mà chưa có hạn mức → 'Không bán trả sau'", async () => {
    render(() => ({ customerId: "c-1", exposure: 1_000_000, currency: "VND", hasOverdue: false }));
    const line = await strip();
    expect(await within(line).findByText("Không có")).toBeInTheDocument();
    expect(within(line).getByText("Không bán trả sau")).toBeInTheDocument();
  });

  it("không bán trả sau và không nợ gì → một câu, không ba số 0", async () => {
    render(() => ({ customerId: "c-1", exposure: 0, currency: "VND", hasOverdue: false }));
    const line = await strip();
    expect(await within(line).findByText("Không bán trả sau")).toBeInTheDocument();
    expect(within(line).queryByText("Quá hạn")).toBeNull();
    expect(within(line).queryByText("Còn dùng được")).toBeNull();
  });

  it("không tải được → nói rõ, bấm Thử lại thì hỏi lại", async () => {
    let failed = true;
    const api = render(() => {
      if (failed) throw apiError(500, "X");
      return position;
    });
    const alert = await screen.findByRole("alert", undefined, { timeout: 8000 });
    expect(alert).toHaveTextContent("Không tải được dư nợ của khách.");
    failed = false;
    await userEvent.click(within(alert).getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("link", { name: /12\.000\.000/ })).toBeInTheDocument();
    expect(api.get.mock.calls.filter(([url]) => url === POSITION).length).toBeGreaterThan(1);
  });

  it("không đọc được hồ sơ công nợ → không có dòng nào, không gọi BE", async () => {
    const api = render(() => position, []);
    await waitFor(() => expect(screen.queryByLabelText("Phụ trách và công nợ")).toBeNull());
    expect(api.get).not.toHaveBeenCalled();
  });
});
