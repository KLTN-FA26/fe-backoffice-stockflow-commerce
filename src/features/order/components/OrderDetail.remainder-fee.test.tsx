/**
 * Màn chi tiết đơn — đóng phần còn lại kèm phí đã thoả thuận (BE PR #150).
 */
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { apiPartialOrder } from "../__fixtures__/order";
import { DETAIL_PATH, renderDetail } from "../__fixtures__/detail";
import {
  ORDER_PERMISSION_SETS,
  orderAction,
  orderActionOrNull,
  pickSelectOption,
} from "../__fixtures__/render";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

describe("OrderDetail — Đóng phần còn lại kèm phí đã thoả thuận", () => {
  const CLOSURE_PATH = `${DETAIL_PATH}/remainder-closure`;
  // Thao tác ghi đơn gửi Idempotency-Key ở header (PR #27), không vào body
  const WITH_KEY = { headers: { "Idempotency-Key": expect.any(String) } };

  async function openClosureDialog(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await orderAction("Đóng phần còn lại"));
    await pickSelectOption(user, /Lý do đóng/, "Khách yêu cầu");
  }
  const submit = (user: ReturnType<typeof userEvent.setup>) =>
    user.click(screen.getAllByRole("button", { name: "Đóng phần còn lại" }).at(-1) as HTMLElement);

  /** `bearer` null = để trống "Bên chịu phí" (HOP-DONG-API-2 §C7: không có mặc định). */
  async function fillFee(
    user: ReturnType<typeof userEvent.setup>,
    bearer: "Khách" | "Công ty" | null = "Khách",
  ) {
    await user.click(screen.getByRole("checkbox", { name: /Giữ một khoản phí/ }));
    await user.type(screen.getByLabelText(/Số tiền phí/), "4.000.000");
    await user.type(screen.getByLabelText(/Lý do giữ phí/), "  Đã in 2 lô  ");
    await user.type(screen.getByLabelText(/Chi tiết đã thoả thuận/), "Khách đồng ý qua điện thoại");
    if (bearer) await user.click(screen.getByRole("radio", { name: bearer }));
  }

  it("bật phí → POST kèm agreedFee {amount (số nguyên VND), reason, detail} đã trim", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.salesStaff, () => apiPartialOrder);
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiPartialOrder });
    const user = userEvent.setup();

    await openClosureDialog(user);
    await fillFee(user);
    await submit(user);

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        CLOSURE_PATH,
        {
          reasonCode: "CUSTOMER_REQUEST",
          agreedFee: {
            amount: 4_000_000,
            reason: "Đã in 2 lô",
            detail: "Khách đồng ý qua điện thoại",
          },
          feeBearer: "CUSTOMER",
        },
        WITH_KEY,
      ),
    );
  });

  it("không bật phí → body không có agreedFee", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.salesStaff, () => apiPartialOrder);
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiPartialOrder });
    const user = userEvent.setup();

    await openClosureDialog(user);
    await submit(user);

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(CLOSURE_PATH, { reasonCode: "CUSTOMER_REQUEST" }, WITH_KEY),
    );
  });

  it("số tiền là ô MoneyInput (chấm nghìn khi gõ, không nhận chữ); để trống thì báo lỗi; số hợp lệ hiện bản xem trước", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.salesStaff, () => apiPartialOrder);
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiPartialOrder });
    const user = userEvent.setup();

    await openClosureDialog(user);
    await fillFee(user);
    // fillFee gõ "4.000.000" → bản xem trước đúng số sẽ gửi
    expect(screen.getByText(/Sẽ ghi nhận: .*4\.000\.000/)).toBeInTheDocument();
    await user.clear(screen.getByLabelText(/Số tiền phí/));
    await user.type(screen.getByLabelText(/Số tiền phí/), "150000");
    expect(screen.getByLabelText(/Số tiền phí/)).toHaveValue("150.000");
    expect(screen.getByText(/Sẽ ghi nhận: .*150\.000/)).toBeInTheDocument();
    // Letters are not typed into the box at all, so a cleared box is an empty amount.
    await user.clear(screen.getByLabelText(/Số tiền phí/));
    await user.type(screen.getByLabelText(/Số tiền phí/), "abc");
    expect(screen.getByLabelText(/Số tiền phí/)).toHaveValue("");
    expect(screen.queryByText(/Sẽ ghi nhận/)).not.toBeInTheDocument();
    await submit(user);

    expect(await screen.findByText("Nhập số tiền nguyên lớn hơn 0")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("phí không hợp lệ (số tiền, lý do, chi tiết) → chặn trước khi gọi API, lỗi từng ô", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.salesStaff, () => apiPartialOrder);
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiPartialOrder });
    const user = userEvent.setup();

    await openClosureDialog(user);
    await user.click(screen.getByRole("checkbox", { name: /Giữ một khoản phí/ }));
    await user.type(screen.getByLabelText(/Số tiền phí/), "abc");
    await submit(user);

    expect(await screen.findByText("Nhập số tiền nguyên lớn hơn 0")).toBeInTheDocument();
    expect(screen.getByText("Nhập lý do giữ phí")).toBeInTheDocument();
    expect(screen.getByText("Nhập chi tiết đã thoả thuận")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();

    // Sửa số tiền → lỗi của ô đó biến mất ngay
    await user.clear(screen.getByLabelText(/Số tiền phí/));
    await user.type(screen.getByLabelText(/Số tiền phí/), "1000");
    expect(screen.queryByText("Nhập số tiền nguyên lớn hơn 0")).not.toBeInTheDocument();
  });

  it("409 CANCELLATION_FEE_BEFORE_PRINTING → dialog giữ nguyên, báo tiếng Việt; bỏ phí rồi gửi lại được", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.salesStaff, () => apiPartialOrder);
    const post = vi
      .spyOn(api, "post")
      .mockRejectedValueOnce(new ApiError(409, "CANCELLATION_FEE_BEFORE_PRINTING", "English"))
      .mockResolvedValueOnce({ data: apiPartialOrder });
    const user = userEvent.setup();

    await openClosureDialog(user);
    await fillFee(user);
    await submit(user);

    expect(await screen.findByText(/Đơn chưa bắt đầu in/)).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText(/Số tiền phí/)).toHaveValue("4.000.000");

    await user.click(screen.getByRole("checkbox", { name: /Giữ một khoản phí/ }));
    await submit(user);
    await waitFor(() =>
      expect(post).toHaveBeenLastCalledWith(
        CLOSURE_PATH,
        { reasonCode: "CUSTOMER_REQUEST" },
        WITH_KEY,
      ),
    );
  });

  it("400 phí vượt giá trị hàng in → câu tiếng Việt nêu giới hạn, dialog giữ nguyên", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.salesStaff, () => apiPartialOrder);
    vi.spyOn(api, "post").mockRejectedValue(new ApiError(400, "VALIDATION_FAILED", "English"));
    const user = userEvent.setup();

    await openClosureDialog(user);
    await fillFee(user);
    await submit(user);

    expect(await screen.findByText(/không vượt giá trị phần hàng in bị đóng/)).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("mở lại hộp thoại thì ô phí được xoá sạch", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.salesStaff, () => apiPartialOrder);
    vi.spyOn(api, "post").mockResolvedValue({ data: apiPartialOrder });
    const user = userEvent.setup();

    await openClosureDialog(user);
    await fillFee(user);
    await user.click(screen.getByRole("button", { name: "Huỷ" }));
    await user.click(await orderAction("Đóng phần còn lại"));

    expect(screen.getByRole("checkbox", { name: /Giữ một khoản phí/ })).not.toBeChecked();
    expect(screen.queryByLabelText(/Số tiền phí/)).not.toBeInTheDocument();
  });

  it("HOP-DONG-API-2 §C7: 'Bên chịu phí' không chọn sẵn; có phí mà chưa chọn → chặn, báo lỗi, KHÔNG gọi API", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.salesStaff, () => apiPartialOrder);
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiPartialOrder });
    const user = userEvent.setup();

    await openClosureDialog(user);
    await fillFee(user, null);
    const bearer = screen.getByRole("group", { name: "Bên chịu phí" });
    expect(within(bearer).getByRole("radio", { name: "Khách" })).not.toBeChecked();
    expect(within(bearer).getByRole("radio", { name: "Công ty" })).not.toBeChecked();
    await submit(user);

    expect(await screen.findByText("Chọn bên chịu phí: khách hay công ty.")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("§C7: Công ty chịu → nói rõ khách không trả, POST kèm feeBearer COMPANY", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.salesStaff, () => apiPartialOrder);
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiPartialOrder });
    const user = userEvent.setup();

    await openClosureDialog(user);
    await fillFee(user, "Công ty");
    expect(screen.getByText(/khách không trả khoản này/)).toBeInTheDocument();
    await submit(user);

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        CLOSURE_PATH,
        expect.objectContaining({ feeBearer: "COMPANY" }),
        WITH_KEY,
      ),
    );
  });

  it("§C7: 400 CANCELLATION_FEE_BEARER_REQUIRED → câu tiếng Việt, giữ hộp thoại", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.salesStaff, () => apiPartialOrder);
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(400, "CANCELLATION_FEE_BEARER_REQUIRED", "Choose who bears the fee"),
    );
    const user = userEvent.setup();

    await openClosureDialog(user);
    await fillFee(user);
    await submit(user);

    expect(await screen.findAllByText("Chọn bên chịu phí: khách hay công ty.")).not.toHaveLength(0);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("phân quyền theo mã (3 vai): Sale có thao tác đóng phần còn lại (kèm bên chịu phí); chỉ-đọc và Kế toán không có", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.salesStaff, () => apiPartialOrder);
    expect(await orderActionOrNull("Đóng phần còn lại")).not.toBeNull();
    for (const permissions of [ORDER_PERMISSION_SETS.readOnly, ORDER_PERMISSION_SETS.accountant]) {
      cleanup();
      vi.restoreAllMocks();
      await renderDetail(permissions, () => apiPartialOrder);
      expect(await orderActionOrNull("Đóng phần còn lại")).toBeNull();
    }
  });
});
