import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { apiOrder, apiOrderAt } from "../../__fixtures__/order";
import {
  REQUESTS_PATH,
  REQUEST_ID,
  WF4_PERMISSION_SETS,
  apiCancellationRequest,
  renderWf4Detail,
  requestPage,
} from "../../__fixtures__/wf4";
import { openOrderDetailTabInFile } from "../../__fixtures__/render";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

async function openApprove(patch: Record<string, unknown>) {
  await renderWf4Detail(WF4_PERMISSION_SETS.sales, {
    [REQUESTS_PATH]: () => requestPage([apiCancellationRequest(patch)]),
  });
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Duyệt huỷ" }));
  return { user, dialog: await screen.findByRole("dialog") };
}

// Các khối được kiểm nằm ở tab "returns" của trang chi tiết đơn (`OrderDetailTabs`)
openOrderDetailTabInFile("returns");

describe("Cancellation fee dialog — round 5 (BO-UX-35)", () => {
  it("shows what the customer paid and that printing has not started; the fee options are locked", async () => {
    const { dialog } = await openApprove({ paidTotal: 23_265_000, printingStarted: false });
    expect(within(dialog).getByText("Khách đã trả")).toBeInTheDocument();
    expect(within(dialog).getByText(/23\.265\.000/)).toBeInTheDocument();
    expect(within(dialog).getByText("Chưa in hàng loạt")).toBeInTheDocument();
    expect(within(dialog).getByRole("radio", { name: "Giữ theo % số tiền đã thu" })).toBeDisabled();
    expect(
      within(dialog).getByRole("radio", { name: "Giữ theo số tiền thoả thuận với khách" }),
    ).toBeDisabled();
    expect(within(dialog).getByText(/không giữ phí được/)).toBeInTheDocument();
  });

  it("once printed, the fee options are open", async () => {
    const { dialog } = await openApprove({ paidTotal: 23_265_000, printingStarted: true });
    expect(within(dialog).getByText("Đã in hàng loạt")).toBeInTheDocument();
    expect(within(dialog).getByRole("radio", { name: "Giữ theo % số tiền đã thu" })).toBeEnabled();
  });

  it("without the BE facts nothing is guessed: options open, no paid line", async () => {
    const { dialog } = await openApprove({});
    expect(within(dialog).queryByText("Khách đã trả")).not.toBeInTheDocument();
    expect(within(dialog).getByRole("radio", { name: "Giữ theo % số tiền đã thu" })).toBeEnabled();
  });

  it("the agreed amount is grouped as typed and its error is tied to the field", async () => {
    const { user, dialog } = await openApprove({ printingStarted: true });
    await user.click(
      within(dialog).getByRole("radio", { name: "Giữ theo số tiền thoả thuận với khách" }),
    );
    await user.click(within(dialog).getByRole("button", { name: "Duyệt và huỷ đơn" }));
    const amount = within(dialog).getByLabelText(/Số tiền phí/);
    expect(amount).toHaveAttribute("aria-invalid", "true");
    const describedBy = amount.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(describedBy.split(" ")[0] ?? "")).toHaveTextContent(
      "Nhập số tiền nguyên lớn hơn 0",
    );
    await user.type(amount, "1500000");
    expect(amount).toHaveValue("1.500.000");
  });
});

describe("Bên chịu phí khi duyệt huỷ — HOP-DONG-API-2 §C7 (E-BO9)", () => {
  const APPROVAL_PATH = `/orders/${apiOrder.orderId}/cancellation-requests/${REQUEST_ID}/approval`;
  const submit = (user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) =>
    user.click(within(dialog).getByRole("button", { name: "Duyệt và huỷ đơn" }));
  const fillAgreed = async (user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) => {
    await user.click(
      within(dialog).getByRole("radio", { name: "Giữ theo số tiền thoả thuận với khách" }),
    );
    await user.type(within(dialog).getByLabelText(/Số tiền phí/), "500000");
    await user.type(within(dialog).getByLabelText(/Lý do giữ phí/), "Phôi đã in");
    await user.type(within(dialog).getByLabelText(/Chi tiết đã thoả thuận/), "Gọi điện");
  };

  it("không phí thì không hỏi bên chịu phí; có phí thì hiện 'Bên chịu phí: Khách / Công ty', không chọn sẵn bên nào", async () => {
    const { user, dialog } = await openApprove({ printingStarted: true });
    expect(within(dialog).queryByRole("group", { name: "Bên chịu phí" })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("radio", { name: "Giữ theo % số tiền đã thu" }));
    const bearer = within(dialog).getByRole("group", { name: "Bên chịu phí" });
    expect(within(bearer).getByRole("radio", { name: "Khách" })).not.toBeChecked();
    expect(within(bearer).getByRole("radio", { name: "Công ty" })).not.toBeChecked();
  });

  it("có phí mà chưa chọn bên chịu phí → báo 'Chọn bên chịu phí', KHÔNG gọi API", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrderAt("CANCELLED") });
    const { user, dialog } = await openApprove({ printingStarted: true });
    await fillAgreed(user, dialog);
    await submit(user, dialog);
    expect(
      await within(dialog).findByText("Chọn bên chịu phí: khách hay công ty."),
    ).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("Công ty khoá cách giữ theo %; đang ở % mà chọn Công ty thì chuyển sang số tiền thoả thuận", async () => {
    const { user, dialog } = await openApprove({ printingStarted: true });
    const percent = within(dialog).getByRole("radio", { name: "Giữ theo % số tiền đã thu" });
    await user.click(percent);
    await user.click(within(dialog).getByRole("radio", { name: "Công ty" }));
    expect(percent).toBeDisabled();
    expect(
      within(dialog).getByRole("radio", { name: "Giữ theo số tiền thoả thuận với khách" }),
    ).toBeChecked();
    expect(within(dialog).getByText(/không theo % số tiền đã thu/)).toBeInTheDocument();
    // Đổi lại Khách thì % mở lại
    await user.click(within(dialog).getByRole("radio", { name: "Khách" }));
    expect(percent).toBeEnabled();
  });

  it("Công ty chịu khoản thoả thuận → POST approval kèm feeBearer COMPANY", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrderAt("CANCELLED") });
    const { user, dialog } = await openApprove({ printingStarted: true });
    await fillAgreed(user, dialog);
    await user.click(within(dialog).getByRole("radio", { name: "Công ty" }));
    await submit(user, dialog);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        APPROVAL_PATH,
        expect.objectContaining({ feeBearer: "COMPANY", agreedFee: expect.anything() }),
        expect.anything(),
      ),
    );
  });

  it("BE 400 CANCELLATION_FEE_BEARER_REQUIRED → câu tiếng Việt trong hộp thoại", async () => {
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(400, "CANCELLATION_FEE_BEARER_REQUIRED", "Choose who bears the fee"),
    );
    const { user, dialog } = await openApprove({ printingStarted: true });
    await fillAgreed(user, dialog);
    await user.click(within(dialog).getByRole("radio", { name: "Khách" }));
    await submit(user, dialog);
    expect(
      await within(dialog).findByText("Chọn bên chịu phí: khách hay công ty."),
    ).toBeInTheDocument();
  });

  it("phân quyền theo mã (3 vai): Sale duyệt được (có ô bên chịu phí); Kế toán và quản lý kho không có nút 'Duyệt huỷ'", async () => {
    await openApprove({ printingStarted: true });
    for (const permissions of [
      WF4_PERMISSION_SETS.accountant,
      WF4_PERMISSION_SETS.warehouseManager,
    ]) {
      cleanup();
      vi.restoreAllMocks();
      await renderWf4Detail(permissions, {
        [REQUESTS_PATH]: () => requestPage([apiCancellationRequest({ printingStarted: true })]),
      });
      // Đợi trang đơn vẽ xong rồi mới kết luận nút không có
      expect((await screen.findAllByText(apiOrder.orderNumber)).length).toBeGreaterThan(0);
      expect(screen.queryByRole("button", { name: "Duyệt huỷ" })).not.toBeInTheDocument();
    }
  });
});
