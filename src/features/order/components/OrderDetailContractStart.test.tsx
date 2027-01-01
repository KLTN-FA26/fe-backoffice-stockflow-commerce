import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { CONTRACT_ORDER_ID, contractDraft, contractOrderDto } from "../__fixtures__/contract";
import { ORDER_PERMISSION_SETS, mockOrderApiGet, renderOrderScreen } from "../__fixtures__/render";
import { OrderDetail } from "./OrderDetail";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const ORDER_PATH = `/orders/${CONTRACT_ORDER_ID}`;
const PATH = `${ORDER_PATH}/contract`;
const SALES: PermissionCode[] = [
  ...ORDER_PERMISSION_SETS.salesStaff,
  SALES_CONTRACT_PERMISSIONS.read,
  SALES_CONTRACT_PERMISSIONS.create,
  SALES_CONTRACT_PERMISSIONS.update,
];

/** An order just made from a quote: no contract until one is drawn up here. */
async function renderNewOrder(permissions = SALES) {
  let drawn = false;
  mockOrderApiGet(permissions, {
    [ORDER_PATH]: () => contractOrderDto,
    [PATH]: () => {
      if (!drawn) throw new ApiError(404, "SALES_CONTRACT_NOT_FOUND", "Đơn chưa có hợp đồng.");
      return contractDraft;
    },
  });
  const post = vi.spyOn(api, "post").mockImplementation(async () => {
    drawn = true;
    return { data: contractDraft };
  });
  await act(async () => {
    renderOrderScreen(<OrderDetail params={Promise.resolve({ id: CONTRACT_ORDER_ID })} />);
  });
  await screen.findByRole("heading", { name: contractOrderDto.orderNumber });
  return { post };
}

afterEach(() => vi.restoreAllMocks());

/** Owner 30/12/2026: "chỗ đặt nút tạo hợp đồng", "trang để làm hợp đồng". */
describe("Drawing up the contract of an order", () => {
  it("the button is the main one of the page, once; no strip sends the reader looking for it", async () => {
    await renderNewOrder();
    const header = within(screen.getByRole("region", { name: "Thao tác đơn" }));
    expect(await header.findByRole("button", { name: "Lập hợp đồng" })).toBeEnabled();
    expect(screen.getAllByRole("button", { name: "Lập hợp đồng" })).toHaveLength(1);
    expect(screen.queryByRole("region", { name: "Việc tiếp theo" })).not.toBeInTheDocument();
  });

  it("whoever may not draw one up reads whose turn it is, without a button", async () => {
    await renderNewOrder([...ORDER_PERMISSION_SETS.salesStaff, SALES_CONTRACT_PERMISSIONS.read]);
    const strip = await screen.findByRole("region", { name: "Việc tiếp theo" });
    expect(strip).toHaveTextContent(/Sale:\s*Lập hợp đồng/);
    expect(screen.queryByRole("button", { name: "Lập hợp đồng" })).not.toBeInTheDocument();
  });

  it("one click draws the draft and the page becomes the contract alone; leaving it brings the order back", async () => {
    const user = userEvent.setup();
    const { post } = await renderNewOrder();
    await user.click(await screen.findByRole("button", { name: "Lập hợp đồng" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(PATH, {}));

    expect(await screen.findByRole("button", { name: "Lưu hợp đồng" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Hợp đồng" })).toHaveTextContent(
      contractDraft.contractNumber,
    );
    expect(screen.queryByRole("region", { name: "Tờ đơn hàng" })).not.toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Bỏ thay đổi" }));
    expect(await screen.findByRole("region", { name: "Tờ đơn hàng" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lưu hợp đồng" })).not.toBeInTheDocument();
  });
});
