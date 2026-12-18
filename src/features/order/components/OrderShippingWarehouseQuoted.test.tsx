/**
 * Owner decision 2026-12-06: the warehouse Sales chose on the quote carries to the order. The shipping-warehouse dialog
 * preselects `quotedWarehouse` when it is still offered (active), and choosing another warehouse only reminds Sales that
 * the fee was priced from the quote's warehouse — no reason asked, the fee never changes. Everything else (changeLock,
 * the "skip the recommended stock" confirmation) works as before.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";

import { OrderDetail } from "./OrderDetail";

import { DETAIL_PATH, HISTORY_PATH } from "../__fixtures__/detail";
import { apiOrder, apiOrderAt } from "../__fixtures__/order";
import {
  mockOrderApiGet,
  openOrderDetailTabInFile,
  renderOrderScreen,
} from "../__fixtures__/render";
import {
  apiCoverage,
  apiOptions,
  CHOOSE_PATH,
  COVERAGE_PATH,
  OPTIONS_PATH,
  SHIPPING_PERMISSION_SETS,
  WH_HCM,
  WH_HN,
} from "../__fixtures__/shipping-warehouse";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const QUOTED_HN = { warehouseId: WH_HN, warehouseCode: "HN01", warehouseName: "Kho Hà Nội" };
const QUOTED_INACTIVE = {
  warehouseId: "11111111-0000-4000-8000-0000000000c3",
  warehouseCode: "DN01",
  warehouseName: "Kho Đà Nẵng",
};
const SUBMIT = "Chọn kho và giữ hàng";
const KEY = { headers: { "Idempotency-Key": expect.stringMatching(/^[0-9a-f-]{36}$/) } };
const NOT_HELD = apiCoverage(
  [
    [0, 8],
    [0, 4],
  ],
  null,
);

async function openWith(options: unknown, button = "Chọn kho xuất", coverage: unknown = NOT_HELD) {
  mockOrderApiGet(SHIPPING_PERMISSION_SETS.coordinator, {
    [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
    [HISTORY_PATH]: () => [],
    [COVERAGE_PATH]: () => coverage,
    [OPTIONS_PATH]: () => options,
  });
  await act(async () => {
    renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
  });
  await screen.findByRole("heading", { name: apiOrder.orderNumber });
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: button }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByRole("radiogroup", { name: "Kho xuất hàng" });
  return { user, dialog };
}

const withQuoted = (quoted: unknown, chosen: string | null = null) => ({
  ...apiOptions(chosen),
  quotedWarehouse: quoted,
});

openOrderDetailTabInFile("delivery");

describe("hộp thoại chọn kho — kho của báo giá (quyết định 2026-12-06)", () => {
  it("kho báo giá còn hoạt động → chọn sẵn kho đó thay cho kho gợi ý, không nhắc phí", async () => {
    const { dialog } = await openWith(withQuoted(QUOTED_HN));
    await waitFor(() =>
      expect(within(dialog).getByRole("radio", { name: /Kho Hà Nội/ })).toBeChecked(),
    );
    expect(within(dialog).getByRole("radio", { name: /Kho TP\.HCM/ })).not.toBeChecked();
    expect(within(dialog).queryByText(/Phí đã tính theo kho/)).toBeNull();
  });

  it("giữ kho báo giá dù kho gợi ý có hàng → gửi ngay, không hỏi xác nhận bỏ hàng có sẵn", async () => {
    const { user, dialog } = await openWith(withQuoted(QUOTED_HN));
    const put = vi.spyOn(api, "put").mockResolvedValue({ data: NOT_HELD });
    await waitFor(() =>
      expect(within(dialog).getByRole("radio", { name: /Kho Hà Nội/ })).toBeChecked(),
    );
    await user.click(within(dialog).getByRole("button", { name: SUBMIT }));
    await waitFor(() => expect(put).toHaveBeenCalledWith(CHOOSE_PATH, { warehouseId: WH_HN }, KEY));
    expect(
      screen.queryByRole("dialog", { name: "Không dùng hàng có sẵn ở kho gợi ý?" }),
    ).toBeNull();
  });

  it("chọn kho khác kho báo giá → nhắc 'Phí đã tính theo kho X', không hỏi lý do, gửi đúng kho đã chọn", async () => {
    const { user, dialog } = await openWith(withQuoted(QUOTED_HN));
    const put = vi.spyOn(api, "put").mockResolvedValue({ data: NOT_HELD });
    await user.click(within(dialog).getByRole("radio", { name: /Kho TP\.HCM/ }));
    expect(within(dialog).getByText("Phí đã tính theo kho Kho Hà Nội")).toBeInTheDocument();
    expect(within(dialog).queryByRole("textbox")).toBeNull();
    await user.click(within(dialog).getByRole("button", { name: SUBMIT }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(CHOOSE_PATH, { warehouseId: WH_HCM }, KEY),
    );
  });

  it("kho báo giá đã ngừng hoạt động (không trong danh sách) → chọn sẵn kho gợi ý và nhắc phí theo kho báo giá", async () => {
    const { dialog } = await openWith(withQuoted(QUOTED_INACTIVE));
    await waitFor(() =>
      expect(within(dialog).getByRole("radio", { name: /Kho TP\.HCM/ })).toBeChecked(),
    );
    expect(within(dialog).getByText("Phí đã tính theo kho Kho Đà Nẵng")).toBeInTheDocument();
  });

  it("đơn đã có kho xuất đúng kho báo giá → không chọn sẵn, không nhắc gì thêm", async () => {
    const { dialog } = await openWith(
      withQuoted(QUOTED_HN, WH_HN),
      "Đổi kho xuất",
      apiCoverage([
        [0, 8],
        [0, 4],
      ]),
    );
    expect(within(dialog).getByRole("radio", { name: /Kho Hà Nội/ })).not.toBeChecked();
    expect(within(dialog).getByRole("radio", { name: /Kho TP\.HCM/ })).not.toBeChecked();
    expect(within(dialog).queryByText(/Phí đã tính theo kho/)).toBeNull();
  });

  it("changeLock ≠ NONE → không chọn sẵn kho báo giá, không nhắc phí, nút khoá", async () => {
    const { dialog } = await openWith({
      ...apiOptions(null, undefined, "PRODUCTION_ORDER_SENT"),
      quotedWarehouse: QUOTED_HN,
    });
    for (const radio of within(dialog).getAllByRole("radio")) expect(radio).not.toBeChecked();
    expect(within(dialog).queryByText(/Phí đã tính theo kho/)).toBeNull();
    expect(within(dialog).getByRole("button", { name: SUBMIT })).toBeDisabled();
  });

  it("không có kho báo giá (đơn không từ báo giá) → như cũ: chọn sẵn kho gợi ý, không nhắc phí", async () => {
    const { dialog } = await openWith(apiOptions());
    await waitFor(() =>
      expect(within(dialog).getByRole("radio", { name: /Kho TP\.HCM/ })).toBeChecked(),
    );
    expect(within(dialog).queryByText(/Phí đã tính theo kho/)).toBeNull();
  });
});
