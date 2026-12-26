/**
 * "Phí giao lại phải hoàn" (D58 §2.L; BE `GET /orders/delivery-failures/refunds-owed`): số phải hoàn in đậm, ô tìm lọc ở FE
 * không gọi lại API; "Ghi đã hoàn" (`payment-refunds:CREATE`) ghi trọn số tiền kèm ngày và mã chuyển khoản, ghi xong thì
 * khoản rời danh sách.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PAYMENT_REFUND_PERMISSIONS } from "@/constants";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { addDaysIso, isoToDateText, todayIso } from "@/lib/format";
import { toast } from "@/components/shared/Toast";

import { WF4_PERMISSION_SETS, callsTo } from "../../__fixtures__/wf4";
import { mockOrderApiGet, renderOrderScreen } from "../../__fixtures__/render";
import { RedeliveryRefundList } from "./RedeliveryRefundList";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(() => vi.restoreAllMocks());

const PATH = "/orders/delivery-failures/refunds-owed";
const RECORD = "Ghi đã hoàn";
const RECORDER: PermissionCode[] = [
  ...WF4_PERMISSION_SETS.accountant,
  PAYMENT_REFUND_PERMISSIONS.create,
];
const apiCase = (patch: Record<string, unknown> = {}) => ({
  caseId: "c-1",
  orderId: "o-1",
  orderNumber: "SO-20261101-000001",
  customerId: "cust-1",
  customerName: "Công ty Mộc An",
  customerCode: "0312345678",
  shipmentId: "s-1",
  receiptNumber: "RR-20261120-0001",
  failureReason: "REFUSED",
  status: "REDELIVERED",
  openedAt: "2026-11-20T03:00:00Z",
  redeliveredAt: "2026-11-25T03:00:00Z",
  redeliveryFeeTotal: 540000,
  redeliveryFeeState: "DROPPED",
  redeliveryFeeRefundOwed: 540000,
  redeliveryFeeCancelledAt: "2026-11-28T03:00:00Z",
  ...patch,
});

/** `cases` is read on every call, so a test may empty it as the BE does once the refund is recorded. */
async function renderList(
  cases: () => unknown[],
  permissions: PermissionCode[] = RECORDER,
  ui = <RedeliveryRefundList />,
) {
  const spy = mockOrderApiGet(permissions, { [PATH]: cases });
  await act(async () => {
    renderOrderScreen(ui);
  });
  return spy;
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: RECORD }));
  return within(await screen.findByRole("dialog"));
}

describe("RedeliveryRefundList (§2.L)", () => {
  it("hiện khoản phải hoàn, gửi limit; đơn mở phần tiền của đơn, khách mở trang khách", async () => {
    const spy = await renderList(() => [apiCase()]);
    expect(await screen.findByRole("link", { name: "SO-20261101-000001" })).toHaveAttribute(
      "href",
      expect.stringContaining("/admin/orders/o-1"),
    );
    expect(screen.getByRole("link", { name: "Công ty Mộc An" })).toHaveAttribute(
      "href",
      "/admin/customers/cust-1",
    );
    expect(screen.getByText("Đã bỏ")).toBeInTheDocument();
    const call = spy.mock.calls.find(([url]) => url === PATH);
    expect((call?.[1] as { params: Record<string, unknown> }).params).toMatchObject({ limit: 200 });
  });

  it("không có ca → trạng thái rỗng riêng", async () => {
    await renderList(() => []);
    expect(await screen.findByText("Không có phí giao lại phải hoàn")).toBeInTheDocument();
  });

  it("ô tìm thu hẹp dòng, KHÔNG gọi lại API", async () => {
    const spy = await renderList(() => [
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

  it.each([
    ["Sale", WF4_PERMISSION_SETS.sales],
    ["Kế toán chỉ xem hoàn tiền", WF4_PERMISSION_SETS.accountant],
  ])("%s: thấy danh sách, không có nút và không có cột thao tác", async (_who, permissions) => {
    await renderList(() => [apiCase()], permissions);
    await screen.findByRole("link", { name: "SO-20261101-000001" });
    expect(screen.queryByRole("button", { name: RECORD })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Thao tác" })).not.toBeInTheDocument();
  });
});

describe("Ghi đã hoàn", () => {
  it("hộp nói rõ khách, tài khoản nhận, số tiền; ghi trọn số tiền một lần rồi khoản rời danh sách", async () => {
    let cases = [apiCase()];
    await renderList(
      () => cases,
      RECORDER,
      <RedeliveryRefundList bankAccount={(orderId) => <span>TK của {orderId}</span>} />,
    );
    const post = vi.spyOn(api, "post").mockImplementation(async () => {
      cases = [];
      return { data: apiCase({ redeliveryFeeRefundOwed: 0 }) };
    });
    const success = vi.spyOn(toast, "success").mockImplementation(() => "");
    const user = userEvent.setup();
    const dialog = await openDialog(user);
    expect(dialog.getByRole("heading")).toHaveTextContent("Ghi đã hoàn · SO-20261101-000001");
    expect(dialog.getByText("Công ty Mộc An")).toBeInTheDocument();
    expect(dialog.getByText("TK của o-1")).toBeInTheDocument();
    expect(dialog.getByText("540.000 ₫")).toBeInTheDocument();
    // The whole amount or nothing: it is shown, not typed
    expect(dialog.queryByLabelText(/Số tiền/)).not.toBeInTheDocument();

    await user.type(dialog.getByLabelText(/Mã tham chiếu sao kê/), "  FT26313987654 ");
    await user.dblClick(dialog.getByRole("button", { name: RECORD }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    expect(post).toHaveBeenCalledTimes(1);
    const [url, body, config] = post.mock.calls[0] ?? [];
    expect(url).toBe("/orders/o-1/delivery-failures/c-1/redelivery-fee-refunds");
    expect(body).toEqual({
      amount: 540000,
      refundedOn: todayIso(),
      reference: "FT26313987654",
      note: undefined,
    });
    expect(JSON.stringify(config)).toMatch(/Idempotency-Key/i);
    expect(success.mock.calls[0]?.[0]).toMatch(/^Đã ghi hoàn 540\.000\s₫\.$/);
    expect(await screen.findByText("Không có phí giao lại phải hoàn")).toBeInTheDocument();
  });

  it("thiếu mã chuyển khoản → nhắc tại ô, không gửi", async () => {
    await renderList(() => [apiCase()]);
    const post = vi.spyOn(api, "post");
    const user = userEvent.setup();
    const dialog = await openDialog(user);
    await user.click(dialog.getByRole("button", { name: RECORD }));
    expect(await dialog.findByText("Nhập mã tham chiếu sao kê")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it.each([
    ["ngày mai", () => addDaysIso(todayIso(), 1)],
    ["trước ngày giao lại", () => "2026-11-24"],
  ])("ngày chuyển là %s → ô không nhận, không gửi", async (_name, day) => {
    await renderList(() => [apiCase()]);
    const post = vi.spyOn(api, "post");
    const user = userEvent.setup();
    const dialog = await openDialog(user);
    const field = dialog.getByRole("textbox", { name: /^Ngày chuyển/ });
    await user.clear(field);
    await user.type(field, isoToDateText(day()));
    await user.type(dialog.getByLabelText(/Mã tham chiếu sao kê/), "FT1");
    await user.click(dialog.getByRole("button", { name: RECORD }));
    await waitFor(() => expect(field).toHaveAttribute("aria-invalid", "true"));
    expect(post).not.toHaveBeenCalled();
  });

  it("BE từ chối ngày → lỗi tại ô, hộp thoại giữ mã đã nhập", async () => {
    await renderList(() => [apiCase({ redeliveredAt: null })]);
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(400, "VALIDATION_FAILED", "Validation failed", { refundedOn: "too early" }),
    );
    const user = userEvent.setup();
    const dialog = await openDialog(user);
    await user.type(dialog.getByLabelText(/Mã tham chiếu sao kê/), "FT26313987654");
    await user.click(dialog.getByRole("button", { name: RECORD }));
    expect(
      await dialog.findByText("Ngày chuyển phải từ ngày giao lại đến hôm nay"),
    ).toBeInTheDocument();
    expect(dialog.getByLabelText(/Mã tham chiếu sao kê/)).toHaveValue("FT26313987654");
  });

  it("người khác vừa ghi (BE không nhận số tiền) → báo, đóng hộp thoại và tải lại danh sách", async () => {
    let cases = [apiCase()];
    const spy = await renderList(() => cases);
    vi.spyOn(api, "post").mockImplementation(async () => {
      cases = [];
      throw new ApiError(400, "VALIDATION_FAILED", "Validation failed", { amount: "owes 0" });
    });
    const failed = vi.spyOn(toast, "error").mockImplementation(() => "");
    const user = userEvent.setup();
    const dialog = await openDialog(user);
    const before = callsTo(spy, PATH);
    await user.type(dialog.getByLabelText(/Mã tham chiếu sao kê/), "FT26313987654");
    await user.click(dialog.getByRole("button", { name: RECORD }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(failed).toHaveBeenCalledWith(
      "Chưa ghi được khoản hoàn",
      "Khoản này vừa được ghi hoàn hoặc đã đổi số tiền. Danh sách đã tải lại.",
    );
    expect(await screen.findByText("Không có phí giao lại phải hoàn")).toBeInTheDocument();
    expect(callsTo(spy, PATH)).toBeGreaterThan(before);
  });

  it("máy chủ hỏng → giữ hộp thoại, bấm lại gửi cùng một khoá", async () => {
    await renderList(() => [apiCase()]);
    const post = vi
      .spyOn(api, "post")
      .mockRejectedValueOnce(new ApiError(503, "SERVICE_UNAVAILABLE", "Down"))
      .mockResolvedValue({ data: apiCase({ redeliveryFeeRefundOwed: 0 }) });
    const user = userEvent.setup();
    const dialog = await openDialog(user);
    await user.type(dialog.getByLabelText(/Mã tham chiếu sao kê/), "FT26313987654");
    await user.click(dialog.getByRole("button", { name: RECORD }));
    expect(await dialog.findByText("Chưa ghi được khoản hoàn")).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: RECORD }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const keys = post.mock.calls.map(([, , config]) => JSON.stringify(config));
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
  });
});
