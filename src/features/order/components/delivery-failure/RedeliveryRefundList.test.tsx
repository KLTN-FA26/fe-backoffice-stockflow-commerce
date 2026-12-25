/**
 * "Phí giao lại phải hoàn tay" (D58 §2.L; BE `GET /orders/delivery-failures/refunds-owed`): chỉ đọc, số phải hoàn in đậm,
 * không có nút "đã hoàn"; ô tìm lọc ở FE, không gọi lại API.
 */
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { WF4_PERMISSION_SETS, callsTo } from "../../__fixtures__/wf4";
import { mockOrderApiGet, renderOrderScreen } from "../../__fixtures__/render";
import { RedeliveryRefundList } from "./RedeliveryRefundList";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(() => vi.restoreAllMocks());

const PATH = "/orders/delivery-failures/refunds-owed";
const apiCase = (patch: Record<string, unknown> = {}) => ({
  caseId: "c-1",
  orderId: "o-1",
  orderNumber: "SO-20261101-000001",
  customerName: "Công ty Mộc An",
  customerCode: "KH-0001",
  shipmentId: "s-1",
  receiptNumber: "RR-20261120-0001",
  failureReason: "REFUSED",
  status: "REDELIVERED",
  openedAt: "2026-11-20T03:00:00Z",
  redeliveryFeeTotal: 540000,
  redeliveryFeeState: "DROPPED",
  redeliveryFeeRefundOwed: 540000,
  redeliveryFeeCancelledAt: "2026-11-28T03:00:00Z",
  ...patch,
});

async function renderList(cases: unknown[]) {
  const spy = mockOrderApiGet(WF4_PERMISSION_SETS.sales, { [PATH]: () => cases });
  await act(async () => {
    renderOrderScreen(<RedeliveryRefundList />);
  });
  return spy;
}

describe("RedeliveryRefundList (§2.L)", () => {
  it("hiện ca phải hoàn, gửi limit; không có nút ghi nhận đã hoàn", async () => {
    const spy = await renderList([apiCase()]);
    expect(await screen.findByRole("link", { name: "SO-20261101-000001" })).toBeInTheDocument();
    expect(screen.getByText("Công ty Mộc An")).toBeInTheDocument();
    expect(screen.getByText("Đã bỏ")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /đã hoàn/i })).not.toBeInTheDocument();
    const call = spy.mock.calls.find(([url]) => url === PATH);
    expect((call?.[1] as { params: Record<string, unknown> }).params).toMatchObject({ limit: 200 });
  });

  it("không có ca → trạng thái rỗng riêng", async () => {
    await renderList([]);
    expect(await screen.findByText("Không có phí giao lại phải hoàn")).toBeInTheDocument();
  });

  it("ô tìm thu hẹp dòng, KHÔNG gọi lại API", async () => {
    const spy = await renderList([
      apiCase(),
      apiCase({ caseId: "c-2", orderId: "o-2", orderNumber: "SO-2", customerName: "Bếp Xanh" }),
    ]);
    await screen.findByRole("link", { name: "SO-2" });
    const before = callsTo(spy, PATH);
    await userEvent
      .setup()
      .type(screen.getByRole("textbox", { name: /Tìm theo mã đơn/ }), "bep xanh");
    expect(screen.queryByRole("link", { name: "SO-20261101-000001" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "SO-2" })).toBeInTheDocument();
    expect(callsTo(spy, PATH)).toBe(before);
  });
});
