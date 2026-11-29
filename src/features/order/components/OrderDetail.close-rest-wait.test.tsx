/**
 * UNH-CR-ORDER (29/11): "Đóng phần còn lại" của CHÍNH đơn (ngoài thẻ) khoá giống bước đóng trên thẻ — khi thẻ "giao một
 * phần rồi đóng phần còn lại" đã bắt đầu mà Kho chưa kiểm xong, nút khoá kèm "Chờ Kho kiểm xong"; kiểm xong thì mở.
 */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DETAIL_PATH, HISTORY_PATH } from "../__fixtures__/detail";
import { apiPartialOrder } from "../__fixtures__/order";
import { ORDER_PERMISSION_SETS, mockOrderApiGet, renderOrderScreen } from "../__fixtures__/render";
import { answeredCard, baseCard, previewOf } from "../__fixtures__/shortage";

import { OrderDetail } from "./OrderDetail";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(() => vi.restoreAllMocks());

async function open(preview: unknown) {
  mockOrderApiGet(ORDER_PERMISSION_SETS.coordinator, {
    [DETAIL_PATH]: () => apiPartialOrder,
    [HISTORY_PATH]: () => [],
    [`${DETAIL_PATH}/shortage`]: () => preview,
  });
  await act(async () => {
    renderOrderScreen(<OrderDetail params={Promise.resolve({ id: baseCard.orderId })} />);
  });
}

/** Nút của ĐƠN (trong menu "⋯" của header) — không lẫn nút cùng tên trên thẻ. */
async function orderLevelClose() {
  const region = await screen.findByRole("region", { name: "Thao tác đơn" });
  const direct = within(region).queryByRole("button", { name: "Đóng phần còn lại" });
  if (direct) return direct;
  const more = within(region).getByRole("button", { name: "Thao tác khác với đơn hàng" });
  if (more.getAttribute("aria-expanded") !== "true") fireEvent.click(more);
  const menu = await screen.findByLabelText("Thao tác khác với đơn hàng", { selector: "div" });
  return within(menu).getByRole("button", { name: "Đóng phần còn lại" });
}

const started = (patch: Record<string, unknown>) =>
  answeredCard("SHIP_PART_CLOSE_REST", { executionStarted: true, ...patch });

describe("OrderDetail — Đóng phần còn lại của đơn chờ Kho kiểm xong", () => {
  it("thẻ đã bắt đầu, Kho chưa kiểm xong → nút của đơn khoá kèm 'Chờ Kho kiểm xong'", async () => {
    await open(previewOf(started({ partialCheckDone: false })));

    await screen.findByRole("region", { name: "Thiếu thùng" });
    await waitFor(async () => expect(await orderLevelClose()).toBeDisabled());
    expect((await orderLevelClose()).getAttribute("title")).toMatch(/^Chờ Kho kiểm xong/);
  });

  it("Kho kiểm xong → nút của đơn mở", async () => {
    await open(previewOf(started({ partialCheckDone: true })));

    await screen.findByRole("region", { name: "Thiếu thùng" });
    expect(await orderLevelClose()).toBeEnabled();
  });

  it("đơn không có thẻ như vậy → không bị chặn ở FE", async () => {
    await open(previewOf(null));

    await screen.findByRole("region", { name: "Thiếu thùng" });
    expect(await orderLevelClose()).toBeEnabled();
  });
});
