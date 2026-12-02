/**
 * WF-04 #1: tạo nhiệm vụ lấy hàng xong thì mở luôn trang nhiệm vụ vừa tạo (không dừng ở danh sách).
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";

import { IDENTITIES, mockFulfillmentApi, renderFulfillmentScreen } from "../__fixtures__/render";
import { ORDER_ID, TASK_ID, apiTask, assignees, bePage, taskCandidate } from "../__fixtures__/task";
import { PickingList } from "./TaskList";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockClear();
});

const { fulfillment } = UI_LABELS;

describe("Tạo nhiệm vụ lấy hàng → mở trang nhiệm vụ", () => {
  it("tạo thành công → chuyển tới nhiệm vụ mới trong tab kho", async () => {
    const user = userEvent.setup();
    const { post } = mockFulfillmentApi(
      IDENTITIES.warehouseManager,
      {
        "/fulfillment/tasks": () => bePage([]),
        "/fulfillment/task-candidates": () => bePage([taskCandidate]),
        "/fulfillment/assignees": () => [assignees[0]],
      },
      { "/fulfillment/tasks": () => apiTask({ taskId: TASK_ID, orderId: ORDER_ID }) },
    );
    renderFulfillmentScreen(<PickingList />, undefined, `?create=${ORDER_ID}`);
    const dialog = await screen.findByRole("dialog");
    await waitFor(() =>
      expect(within(dialog).getByRole("combobox", { name: "Người được gán" })).toHaveTextContent(
        "Hoàng Anh Tuấn",
      ),
    );
    await user.click(within(dialog).getByRole("button", { name: fulfillment.action.create }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(`/admin/warehouse-map/HCM/picking/${TASK_ID}`),
    );
  });
});
