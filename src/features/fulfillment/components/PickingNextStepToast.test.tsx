/**
 * WF04 (owner): lấy hàng xong → toast có nút "Kiểm thùng →" tới hàng chờ kiểm thùng của kho, đơn vừa lấy xong được làm nổi
 * (`?highlight=<taskId>`). Một toast cho mỗi task; người không xem được trang kiểm thùng chỉ thấy toast không nút.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TOAST_MESSAGES, UI_LABELS, WF04_NEXT_STEP_LABELS } from "@/constants";

import { apiPickLines } from "../__fixtures__/pick-lines";
import { renderPickingDetail } from "../__fixtures__/picking-detail";
import { IDENTITIES } from "../__fixtures__/render";
import { TASK_ID, apiTask } from "../__fixtures__/task";

const toast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  info: vi.fn(),
}));
vi.mock("@/components/shared/Toast", () => ({ toast }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  toast.success.mockClear();
});

const allPicked = () =>
  apiPickLines().map((line) => ({
    ...line,
    status: "PICKED" as const,
    pickedQty: line.allocatedQty,
  }));

async function completePicking(identity: Parameters<typeof renderPickingDetail>[0]) {
  const user = userEvent.setup();
  renderPickingDetail(identity, apiTask({ pickStatus: "PICKING" }), { lines: allPicked() });
  const label = UI_LABELS.fulfillment.action.completePicking;
  await user.click(await screen.findByRole("button", { name: label }));
  await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: label }));
  await waitFor(() => expect(toast.success).toHaveBeenCalled());
  return toast.success.mock.calls[0] as [string, undefined, { id: string; action?: unknown }];
}

describe("PickingDetail — toast việc kế tiếp sau khi lấy hàng xong", () => {
  it("có quyền xem trang kiểm thùng → nút 'Kiểm thùng →' tới hàng chờ của kho, làm nổi đúng task", async () => {
    const [title, , options] = await completePicking(IDENTITIES.warehouseStaff);
    expect(title).toBe(TOAST_MESSAGES.fulfillment.pickingCompleted);
    expect(options.id).toBe(`picking-done:${TASK_ID}`);
    expect(options.action).toEqual({
      label: WF04_NEXT_STEP_LABELS.afterPicking,
      href: expect.stringMatching(new RegExp(`/packing\\?highlight=${TASK_ID}$`)),
    });
  });

  it("không có quyền xem trang kiểm thùng → toast không có nút", async () => {
    const [, , options] = await completePicking({
      permissions: IDENTITIES.warehouseStaff.permissions.filter(
        (code) => code !== "fulfillment-packages:VIEW_PAGE",
      ),
    });
    expect(options.action).toBeUndefined();
  });
});
