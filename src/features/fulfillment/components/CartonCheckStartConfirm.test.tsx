/**
 * WF-04 #6: bắt đầu kiểm thùng khi nhiệm vụ được gán lấy hàng cho người khác → hỏi lại một lần (không chặn).
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";

import { CARTON_CHECK_PATH, startedSession } from "../__fixtures__/carton-check";
import { renderCartonCheckStation } from "../__fixtures__/carton-check-render";
import { IDENTITIES } from "../__fixtures__/render";
import { OTHER_PICKER_ID, pickedTask } from "../__fixtures__/task";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const L = UI_LABELS.cartonCheck;
const START = `${CARTON_CHECK_PATH}/packing-start`;

function render(assignedUserId: string) {
  return renderCartonCheckStation({
    identity: IDENTITIES.warehouseStaff,
    task: pickedTask({ assignedUserId, assignedUserName: "Nguyễn Văn Đạt" }),
    post: (state) => ({
      [START]: () => {
        state.session = startedSession();
        return state.session;
      },
    }),
  });
}

describe("Bắt đầu kiểm thùng — người được gán lấy hàng khác người bấm", () => {
  it("hỏi lại, nêu tên người được gán; Quay lại thì không gọi BE", async () => {
    const user = userEvent.setup();
    const { post } = render(OTHER_PICKER_ID);
    await user.click(await screen.findByRole("button", { name: L.action.start }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Nguyễn Văn Đạt/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: L.startConfirm.cancel }));
    expect(post).not.toHaveBeenCalled();
  });

  it("Vẫn bắt đầu → gọi packing-start một lần", async () => {
    const user = userEvent.setup();
    const { post } = render(OTHER_PICKER_ID);
    await user.click(await screen.findByRole("button", { name: L.action.start }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: L.startConfirm.confirm }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(START));
    // packing-start once; the label issue that follows the start (carton-labels, 08 mục 6) is a separate call.
    expect(post.mock.calls.filter(([path]) => path === START)).toHaveLength(1);
  });

  it("chính người được gán bắt đầu → không hỏi, gọi thẳng", async () => {
    const user = userEvent.setup();
    const { post } = renderCartonCheckStation({
      identity: IDENTITIES.warehouseStaff,
      post: (state) => ({
        [START]: () => {
          state.session = startedSession();
          return state.session;
        },
      }),
    });
    await user.click(await screen.findByRole("button", { name: L.action.start }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(START));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
