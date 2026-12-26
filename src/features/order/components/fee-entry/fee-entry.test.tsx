/**
 * Phí của khách do Kế toán nhập (HOP-DONG-API-L6 §D, §E): "Phí giao lại chờ nhập" và "Phụ phí đổi địa chỉ chờ nhập".
 * Danh sách hiện, nhập một lần (0 được), cổng quyền READ, chỉ người có CREATE thấy nút nhập (Sale không).
 */
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADDRESS_CHANGE_FEE_PERMISSIONS, REDELIVERY_FEE_PERMISSIONS } from "@/constants";
import { api } from "@/lib/api/client";
import { toast } from "@/components/shared/Toast";

import { WF4_PERMISSION_SETS } from "../../__fixtures__/wf4";
import { mockOrderApiGet, renderOrderScreen } from "../../__fixtures__/render";
import { AddressSurchargeList } from "./AddressSurchargeList";
import { RedeliveryFeeList } from "./RedeliveryFeeList";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(() => vi.restoreAllMocks());

const FEES_PATH = "/orders/delivery-failures/fees-pending";
const SURCHARGES_PATH = "/orders/address-changes/surcharges-pending";
const ACCOUNTANT: PermissionCode[] = [
  ...WF4_PERMISSION_SETS.accountant,
  REDELIVERY_FEE_PERMISSIONS.read,
  REDELIVERY_FEE_PERMISSIONS.create,
  ADDRESS_CHANGE_FEE_PERMISSIONS.read,
  ADDRESS_CHANGE_FEE_PERMISSIONS.create,
];
const READ_ONLY: PermissionCode[] = [
  ...WF4_PERMISSION_SETS.accountant,
  REDELIVERY_FEE_PERMISSIONS.read,
  ADDRESS_CHANGE_FEE_PERMISSIONS.read,
];

const apiCase = (patch: Record<string, unknown> = {}) => ({
  caseId: "c-1",
  orderId: "o-1",
  orderNumber: "SO-20261101-000001",
  customerName: "Công ty Mộc An",
  shipmentId: "s-1",
  shipmentCode: "SH-20261210-0007",
  failureReason: "REFUSED",
  status: "REDELIVERY",
  legacy: false,
  faultGroup: "CUSTOMER",
  version: 4,
  decisions: [
    {
      decisionId: "d-1",
      seq: 1,
      decision: "REDELIVER_SEPARATE",
      decidedAt: "2026-12-11T03:00:00Z",
      feeExpected: true,
      feePending: true,
    },
  ],
  ...patch,
});

const apiSurcharge = (patch: Record<string, unknown> = {}) => ({
  changeId: "ch-1",
  orderId: "o-2",
  orderNumber: "SO-20261101-000002",
  changedAt: "2026-12-12T03:00:00Z",
  note: "Khách dời kho",
  previous: { line1: "12 Lê Lợi", provinceName: "TP.HCM" },
  next: { line1: "5 Nguyễn Trãi", provinceName: "Hà Nội" },
  surcharge: null,
  surchargeEnteredAt: null,
  pending: true,
  ...patch,
});

async function render(
  ui: React.ReactElement,
  permissions: PermissionCode[],
  routes: Record<string, () => unknown>,
) {
  const spy = mockOrderApiGet(permissions, routes);
  await act(async () => {
    renderOrderScreen(ui);
  });
  return spy;
}

describe("RedeliveryFeeList (§D)", () => {
  it("hiện quyết định chờ phí, gửi limit; ca không còn chờ thì không hiện", async () => {
    const spy = await render(<RedeliveryFeeList />, ACCOUNTANT, {
      [FEES_PATH]: () => [
        apiCase(),
        apiCase({
          caseId: "c-2",
          orderNumber: "SO-ENTERED",
          decisions: [{ ...apiCase().decisions[0], decisionId: "d-2", feePending: false }],
        }),
      ],
    });
    expect(await screen.findByRole("link", { name: "SO-20261101-000001" })).toBeInTheDocument();
    expect(screen.getByText("SH-20261210-0007")).toBeInTheDocument();
    expect(screen.queryByText("SO-ENTERED")).not.toBeInTheDocument();
    const call = spy.mock.calls.find(([url]) => url === FEES_PATH);
    expect((call?.[1] as { params: Record<string, unknown> }).params).toMatchObject({ limit: 200 });
  });

  it("nhập 0 được: gửi {amount: 0, version} một lần, có Idempotency-Key", async () => {
    await render(<RedeliveryFeeList />, ACCOUNTANT, { [FEES_PATH]: () => [apiCase()] });
    const post = vi.spyOn(api, "post").mockResolvedValue({
      data: apiCase({
        decisions: [{ ...apiCase().decisions[0], feePending: false }],
        redeliveryFeeTotal: 0,
      }),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Nhập phí" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Số tiền/), "0");
    await user.click(within(dialog).getByRole("button", { name: "Ghi phí" }));
    await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0] ?? [];
    expect(url).toBe("/orders/o-1/delivery-failures/c-1/decisions/d-1/fee");
    expect(body).toEqual({ amount: 0, version: 4 });
    expect(JSON.stringify(config)).toMatch(/Idempotency-Key/i);
  });

  it("ghi xong: phí lớn hơn 0 có đường sang đợt thanh toán của đơn, phí 0 không sinh đợt nào nên không có", async () => {
    await render(<RedeliveryFeeList />, ACCOUNTANT, { [FEES_PATH]: () => [apiCase()] });
    vi.spyOn(api, "post").mockResolvedValue({ data: apiCase() });
    const success = vi.spyOn(toast, "success").mockImplementation(() => undefined);
    const user = userEvent.setup();
    const enter = async (amount: string) => {
      await user.click(await screen.findByRole("button", { name: "Nhập phí" }));
      const dialog = await screen.findByRole("dialog");
      await user.type(within(dialog).getByLabelText(/Số tiền/), amount);
      await user.click(within(dialog).getByRole("button", { name: "Ghi phí" }));
      await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    };
    await enter("150000");
    expect(success.mock.lastCall?.[2]?.action).toEqual({
      label: "Đợt thanh toán của đơn →",
      href: "/admin/orders/o-1#payment",
    });
    await enter("0");
    expect(success).toHaveBeenCalledTimes(2);
    expect(success.mock.lastCall?.[2]?.action).toBeUndefined();
  });

  it("đã có người nhập (409) → báo và đóng hộp thoại, không gửi lại", async () => {
    await render(<RedeliveryFeeList />, ACCOUNTANT, { [FEES_PATH]: () => [apiCase()] });
    const { ApiError } = await import("@/lib/api/error");
    const post = vi
      .spyOn(api, "post")
      .mockRejectedValue(
        new ApiError(409, "DELIVERY_FAILURE_FEE_ALREADY_ENTERED", "Fee already entered"),
      );
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Nhập phí" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Số tiền/), "150000");
    await user.click(within(dialog).getByRole("button", { name: "Ghi phí" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("chỉ READ: thấy danh sách, không có nút nhập", async () => {
    await render(<RedeliveryFeeList />, READ_ONLY, { [FEES_PATH]: () => [apiCase()] });
    expect(await screen.findByRole("link", { name: "SO-20261101-000001" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nhập phí" })).not.toBeInTheDocument();
  });

  it("Sale (không có quyền phí) → bị chặn, không gọi danh sách", async () => {
    const spy = await render(<RedeliveryFeeList />, WF4_PERMISSION_SETS.sales, {
      [FEES_PATH]: () => [apiCase()],
    });
    await screen.findByText(/không có quyền/i);
    expect(spy.mock.calls.some(([url]) => url === FEES_PATH)).toBe(false);
    expect(screen.queryByRole("button", { name: "Nhập phí" })).not.toBeInTheDocument();
  });
});

describe("AddressSurchargeList (§E)", () => {
  it("hiện lần đổi chờ phụ phí; dòng đã nhập không hiện", async () => {
    await render(<AddressSurchargeList />, ACCOUNTANT, {
      [SURCHARGES_PATH]: () => [
        apiSurcharge(),
        apiSurcharge({
          changeId: "ch-2",
          orderNumber: "SO-DONE",
          pending: false,
          surcharge: 0,
          surchargeEnteredAt: "2026-12-13T03:00:00Z",
        }),
      ],
    });
    expect(await screen.findByRole("link", { name: "SO-20261101-000002" })).toBeInTheDocument();
    // This queue has no customer to search by, so its box does not promise one
    expect(screen.getByPlaceholderText("Tìm theo mã đơn, địa chỉ mới hoặc ghi chú")).toBeVisible();
    expect(screen.getByText("Khách dời kho")).toBeInTheDocument();
    expect(screen.queryByText("SO-DONE")).not.toBeInTheDocument();
  });

  it("nhập 0 được: gửi {amount: 0} một lần tới đúng lần đổi", async () => {
    await render(<AddressSurchargeList />, ACCOUNTANT, {
      [SURCHARGES_PATH]: () => [apiSurcharge()],
    });
    const post = vi.spyOn(api, "post").mockResolvedValue({
      data: apiSurcharge({
        pending: false,
        surcharge: 0,
        surchargeEnteredAt: "2026-12-13T03:00:00Z",
      }),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Nhập phí" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Số tiền/), "0");
    await user.click(within(dialog).getByRole("button", { name: "Ghi phí" }));
    await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body] = post.mock.calls[0] ?? [];
    expect(url).toBe("/orders/o-2/address-changes/ch-1/surcharge");
    expect(body).toEqual({ amount: 0 });
  });

  it("ô trống → không gửi", async () => {
    await render(<AddressSurchargeList />, ACCOUNTANT, {
      [SURCHARGES_PATH]: () => [apiSurcharge()],
    });
    const post = vi.spyOn(api, "post");
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Nhập phí" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Ghi phí" })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it("Sale (không có quyền phụ phí) → bị chặn, không có nút nhập", async () => {
    const spy = await render(<AddressSurchargeList />, WF4_PERMISSION_SETS.sales, {
      [SURCHARGES_PATH]: () => [apiSurcharge()],
    });
    await screen.findByText(/không có quyền/i);
    expect(spy.mock.calls.some(([url]) => url === SURCHARGES_PATH)).toBe(false);
    expect(screen.queryByRole("button", { name: "Nhập phí" })).not.toBeInTheDocument();
  });
});
