/**
 * WF-04 #7 (docs 08 BR-12): Quản lý kho giao phiên kiểm thùng đang làm cho nhân viên kho khác.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CARTON_CHECK_ERROR_MESSAGES,
  FULFILLMENT_PACKING_ASSIGNMENT_PERMISSIONS,
  UI_LABELS,
} from "@/constants";
import { ApiError } from "@/lib/api/error";
import { toast } from "@/components/shared/Toast";

import { CARTON_CHECK_PATH, apiSession, startedSession } from "../__fixtures__/carton-check";
import { renderCartonCheckStation } from "../__fixtures__/carton-check-render";
import { IDENTITIES, pickSelectOption } from "../__fixtures__/render";
import { OTHER_PICKER_ID, PICKER_ID, assignees } from "../__fixtures__/task";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const L = UI_LABELS.cartonCheck.handOver;

/** "Giao phiên cho người khác" nằm trong ▾ ở góc phải trên của trạm (anh chốt 05/12/2026). */
async function openHandOver(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole("button", { name: UI_LABELS.cartonCheck.action.printMore }),
  );
  await user.click(await screen.findByRole("button", { name: L.action }));
}
const URL = `${CARTON_CHECK_PATH}/packing-assignment`;
const manager = {
  permissions: [
    ...IDENTITIES.warehouseManager.permissions,
    FULFILLMENT_PACKING_ASSIGNMENT_PERMISSIONS.update,
  ],
};

function render(identity = manager, session = startedSession()) {
  return renderCartonCheckStation({
    identity,
    session,
    get: { "/fulfillment/assignees": () => assignees },
    put: (state) => ({
      [URL]: (_params, body) => {
        state.session = startedSession({
          startedBy: (body as { assignedUserId: string }).assignedUserId,
          startedByName: "Nguyễn Văn Đạt",
        });
        return state.session;
      },
    }),
  });
}

describe("Giao phiên kiểm thùng", () => {
  it("quản lý kho chọn người nhận → PUT packing-assignment, đóng hộp, phiên hiện người mới", async () => {
    const user = userEvent.setup();
    const { put } = render();
    await openHandOver(user);
    const dialog = await screen.findByRole("dialog");
    await pickSelectOption(user, "Người được gán", /Nguyễn Văn Đạt/);
    await user.click(within(dialog).getByRole("button", { name: L.submit }));
    await waitFor(() => expect(put).toHaveBeenCalledWith(URL, { assignedUserId: OTHER_PICKER_ID }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // Người kiểm nằm trên dòng meta dưới số đơn: "Người bắt đầu: <tên>"
    expect(
      await screen.findByText(`${UI_LABELS.cartonCheck.status.starter}: Nguyễn Văn Đạt`),
    ).toBeInTheDocument();
  });

  it("không giao lại cho người đang giữ phiên: nút Giao khoá, nói rõ lý do", async () => {
    const user = userEvent.setup();
    const { put } = render();
    await openHandOver(user);
    const dialog = await screen.findByRole("dialog");
    await pickSelectOption(user, "Người được gán", /Hoàng Anh Tuấn/);
    expect(within(dialog).getByText(L.alreadyHolds)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: L.submit })).toBeDisabled();
    expect(put).not.toHaveBeenCalled();
  });

  it("BE từ chối (409 phiên không còn In Progress) → câu lỗi trong hộp, hộp vẫn mở", async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, "error").mockImplementation(() => "");
    const { put } = renderCartonCheckStation({
      identity: manager,
      session: startedSession(),
      get: { "/fulfillment/assignees": () => assignees },
      put: () => ({
        [URL]: () => {
          throw new ApiError(409, "PACK_STATE_CONFLICT", "x");
        },
      }),
    });
    await openHandOver(user);
    const dialog = await screen.findByRole("dialog");
    await pickSelectOption(user, "Người được gán", /Nguyễn Văn Đạt/);
    await user.click(within(dialog).getByRole("button", { name: L.submit }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(
      await within(await screen.findByRole("dialog")).findByText(
        CARTON_CHECK_ERROR_MESSAGES.PACK_STATE_CONFLICT,
      ),
    ).toBeInTheDocument();
  });

  it("không có quyền giao phiên (nhân viên kho, hay quản lý thiếu mã quyền) → không có nút", async () => {
    render(IDENTITIES.warehouseManager);
    await screen.findByText(/SO-20261010-000431/);
    expect(screen.queryByRole("button", { name: L.action })).toBeNull();
  });

  it("phiên chưa bắt đầu (Pending) → không có gì để giao", async () => {
    render(manager, apiSession());
    await screen.findByText(/SO-20261010-000431/);
    expect(screen.queryByRole("button", { name: L.action })).toBeNull();
  });

  it("người giữ phiên là chính mình vẫn thấy nút (quản lý giao việc của mình đi)", async () => {
    const user = userEvent.setup();
    render(manager, startedSession({ startedBy: PICKER_ID }));
    await user.click(
      await screen.findByRole("button", { name: UI_LABELS.cartonCheck.action.printMore }),
    );
    expect(await screen.findByRole("button", { name: L.action })).toBeInTheDocument();
  });
});
