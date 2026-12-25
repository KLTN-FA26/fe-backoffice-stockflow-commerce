/**
 * WEB-BACK-0303: lấy hàng xong → nút chính "Về đơn SO-…" ở đầu trang và ở thẻ trạng thái, chỉ khi người xem mở được màn đơn
 * (`sales-orders:VIEW_PAGE` + `:READ`). Không tự chuyển trang.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ROUTES,
  ORDER_FLOW_LABELS,
  ORDER_PERMISSIONS,
  PICK_SHEET_LABELS,
  UI_LABELS,
} from "@/constants";

import { apiPickLines } from "../__fixtures__/pick-lines";
import { renderPickingDetail } from "../__fixtures__/picking-detail";
import { IDENTITIES } from "../__fixtures__/render";
import { ORDER_ID, apiTask, pickedTask } from "../__fixtures__/task";

const replace = vi.hoisted(() => vi.fn());
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));

afterEach(() => vi.restoreAllMocks());

const NUMBER = "SO-20261201-000019";
const back = ORDER_FLOW_LABELS.backToOrder(NUMBER);
const WITH_ORDER = {
  permissions: [
    ...IDENTITIES.warehouseStaff.permissions,
    ORDER_PERMISSIONS.viewPage,
    ORDER_PERMISSIONS.read,
  ],
};
const allPicked = () =>
  apiPickLines().map((line) => ({
    ...line,
    status: "PICKED" as const,
    pickedQty: line.allocatedQty,
  }));

describe("PickingDetail — nút Về đơn sau khi lấy hàng xong", () => {
  it("task đã lấy xong + có quyền đơn → một nút ở đầu trang, mở chi tiết đơn", async () => {
    renderPickingDetail(WITH_ORDER, pickedTask({ orderNumber: NUMBER }), { lines: allPicked() });
    const buttons = await screen.findAllByRole("link", { name: back });
    expect(buttons).toHaveLength(1);
    for (const button of buttons)
      expect(button).toHaveAttribute("href", ADMIN_ROUTES.orders.detail(ORDER_ID));
    expect(push).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("bấm Hoàn tất lấy hàng → ngay sau đó nút Về đơn hiện, KHÔNG tự chuyển trang", async () => {
    const user = userEvent.setup();
    renderPickingDetail(WITH_ORDER, apiTask({ pickStatus: "PICKING", orderNumber: NUMBER }), {
      lines: allPicked(),
    });
    expect(screen.queryByRole("link", { name: back })).toBeNull();
    await user.click(
      await screen.findByRole("button", { name: UI_LABELS.fulfillment.action.completePicking }),
    );
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: UI_LABELS.fulfillment.action.completePicking,
      }),
    );
    await waitFor(() => expect(screen.getAllByRole("link", { name: back })).toHaveLength(1));
    expect(push).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("task chưa có số đơn → nhãn chung 'Về đơn hàng', không bịa số", async () => {
    renderPickingDetail(WITH_ORDER, pickedTask(), { lines: allPicked() });
    const buttons = await screen.findAllByRole("link", { name: ORDER_FLOW_LABELS.backToOrder() });
    expect(buttons[0]).toHaveAttribute("href", ADMIN_ROUTES.orders.detail(ORDER_ID));
  });

  it("nhân viên kho không có quyền đọc đơn → không có nút", async () => {
    renderPickingDetail(IDENTITIES.warehouseStaff, pickedTask({ orderNumber: NUMBER }), {
      lines: allPicked(),
    });
    // Đầu trang đã vẽ xong (nút phiếu in là nút viền ai cũng thấy)
    await screen.findByRole("button", { name: PICK_SHEET_LABELS.action });
    expect(screen.queryByRole("link", { name: /^Về đơn/ })).toBeNull();
  });

  it("chỉ có VIEW_PAGE (thiếu READ) → không có nút (màn đơn sẽ không tải được dữ liệu)", async () => {
    renderPickingDetail(
      { permissions: [...IDENTITIES.warehouseStaff.permissions, ORDER_PERMISSIONS.viewPage] },
      pickedTask({ orderNumber: NUMBER }),
      { lines: allPicked() },
    );
    // Đầu trang đã vẽ xong (nút phiếu in là nút viền ai cũng thấy)
    await screen.findByRole("button", { name: PICK_SHEET_LABELS.action });
    expect(screen.queryByRole("link", { name: /^Về đơn/ })).toBeNull();
  });

  it("task còn đang lấy → chưa có nút Về đơn", async () => {
    renderPickingDetail(WITH_ORDER, apiTask({ pickStatus: "PICKING", orderNumber: NUMBER }), {
      lines: apiPickLines(),
    });
    expect(
      await screen.findByRole("list", { name: UI_LABELS.fulfillment.taskLifecycle }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Về đơn/ })).toBeNull();
  });
});
