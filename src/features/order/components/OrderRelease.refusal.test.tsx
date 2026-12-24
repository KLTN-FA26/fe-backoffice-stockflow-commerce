/**
 * Release đơn — những gì hộp thoại làm khi BE từ chối hoặc tranh chấp (docs 17 BR-02, §4.2 bước 5): thẻ "Chưa release
 * được" cho đợt khi ký chưa thu đủ, đơn đã đổi trạng thái, OPTIMISTIC_LOCK / LOCK_TIMEOUT, Idempotency-Key, lỗi 400
 * `warehouseId` ngay tại ô Kho, kho rỗng, ô kho khoá tới khi tải xong.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ORDER_RELEASE_LABELS } from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { toast } from "@/components/shared/Toast";

import { DETAIL_PATH } from "../__fixtures__/detail";
import { apiOrder } from "../__fixtures__/order";
import { pickSelectOption, ORDER_PERMISSION_SETS } from "../__fixtures__/render";
import {
  keyOfCall,
  openReleaseDialog,
  RELEASE_PATH,
  renderConfirmedScreen,
} from "../__fixtures__/release";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const detailCalls = () =>
  vi.mocked(api.get).mock.calls.filter(([url]) => url === DETAIL_PATH).length;

async function submitRelease(error?: ApiError) {
  await renderConfirmedScreen();
  const { user, dialog } = await openReleaseDialog();
  const post = vi.spyOn(api, "post");
  if (error) post.mockRejectedValue(error);
  else post.mockResolvedValue({ data: apiOrder });
  await pickSelectOption(user, /Kho xuất hàng/, "HN01 — Kho Hà Nội");
  await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
  return { user, dialog, post };
}

describe("thẻ 'Chưa ra lệnh xuất kho được' (đợt ON_SIGNING) — không chỉ ẩn nút", () => {
  const canReadPayments = [
    ...ORDER_PERMISSION_SETS.warehouseManager,
    PAYMENT_INSTALLMENT_PERMISSIONS.read,
  ];
  const installments = (onSigningPaid: boolean) => ({
    paymentStatus: onSigningPaid ? "PAID" : "PARTIALLY_PAID",
    total: 350_000,
    paid: onSigningPaid ? 350_000 : 200_000,
    outstanding: onSigningPaid ? 0 : 150_000,
    onSigningPaid,
    currency: "VND",
    installments: [
      {
        installmentId: "i-1",
        seq: 1,
        name: "Khi ký",
        amount: 350_000,
        paidAmount: onSigningPaid ? 350_000 : 200_000,
        status: onSigningPaid ? "PAID" : "PARTIALLY_PAID",
      },
    ],
  });

  it("Pending Payment, quản lý kho không đọc được installments → thẻ giải thích và không có nút", async () => {
    await renderConfirmedScreen("PENDING_PAYMENT", { paymentTerm: undefined });
    const card = await screen.findByText("Chưa ra lệnh xuất kho được");
    const block = card.closest("div") as HTMLElement;
    expect(block).not.toHaveTextContent(/BR-/);
    expect(within(block).getByText(/chờ thu đủ đợt khi ký/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xuất kho" })).not.toBeInTheDocument();
  });

  it("có quyền đọc, ON_SIGNING chưa thu đủ → thẻ giải thích dù response đơn thiếu paymentTerm", async () => {
    await renderConfirmedScreen(
      "PENDING_PAYMENT",
      { paymentTerm: undefined },
      canReadPayments,
      undefined,
      undefined,
      () => installments(false),
    );
    expect(await screen.findByText("Chưa ra lệnh xuất kho được")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xuất kho" })).not.toBeInTheDocument();
  });

  it("có quyền đọc, ON_SIGNING đã thu đủ → không có thẻ blocker", async () => {
    await renderConfirmedScreen(
      "PENDING_PAYMENT",
      { paymentTerm: undefined },
      canReadPayments,
      undefined,
      undefined,
      () => installments(true),
    );
    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        `/installments/orders/${apiOrder.orderId}`,
        expect.anything(),
      ),
    );
    await waitFor(() =>
      expect(screen.queryByText("Chưa ra lệnh xuất kho được")).not.toBeInTheDocument(),
    );
  });

  it("người không có sales-order-releases:UPDATE (Sales) không thấy thẻ", async () => {
    await renderConfirmedScreen("PENDING_PAYMENT", {}, ORDER_PERMISSION_SETS.salesStaff);
    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    expect(screen.queryByText("Chưa ra lệnh xuất kho được")).not.toBeInTheDocument();
  });
});

describe("lý do BE từ chối hiện trong hộp thoại, kèm mã quy tắc", () => {
  it("CONFLICT (đơn không còn CONFIRMED) → đóng hộp thoại, toast, tải lại đơn", async () => {
    const toastError = vi.spyOn(toast, "error");
    await submitRelease(new ApiError(409, "CONFLICT", "x"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(toastError).toHaveBeenCalledWith(
      "Không ra lệnh xuất kho được",
      expect.stringMatching(/không còn ở trạng thái được ra lệnh xuất kho/),
    );
    await waitFor(() => expect(detailCalls()).toBe(2));
  });
});

describe("tranh chấp đồng thời — không tự gửi lại, vẫn bấm lại được", () => {
  it("OPTIMISTIC_LOCK → báo tại chỗ, GIỮ kho đã chọn, tải lại đơn, không tự gửi lại; bấm lại → gửi lần hai", async () => {
    const { user, dialog, post } = await submitRelease(new ApiError(409, "OPTIMISTIC_LOCK", "x"));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Đơn vừa được người khác cập nhật",
    );
    await waitFor(() => expect(detailCalls()).toBe(2));
    expect(post).toHaveBeenCalledTimes(1);
    expect(within(dialog).getByRole("combobox", { name: /Kho xuất hàng/ })).toHaveTextContent(
      "HN01 — Kho Hà Nội",
    );

    post.mockResolvedValue({ data: apiOrder });
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  });

  it("LOCK_TIMEOUT → 'đang được xử lý ở nơi khác', KHÔNG tải lại vội, không tự gửi lại, vẫn bấm lại được", async () => {
    const { user, dialog, post } = await submitRelease(new ApiError(409, "LOCK_TIMEOUT", "x"));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "đang được xử lý ở nơi khác",
    );
    expect(detailCalls()).toBe(1);
    expect(post).toHaveBeenCalledTimes(1);
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  });
});

describe("Idempotency-Key của release", () => {
  it("lần đầu có key; BE nhả claim (LOCK_TIMEOUT) → bấm lại cùng nội dung dùng CÙNG key, mỗi lần bấm đúng một request", async () => {
    const { user, dialog, post } = await submitRelease(new ApiError(409, "LOCK_TIMEOUT", "x"));
    const first = keyOfCall(post.mock.calls, 0);
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    await within(dialog).findByRole("alert");
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(keyOfCall(post.mock.calls, 1)).toBe(first);
  });

  it("mất mạng (không biết BE đã chạy chưa) → giữ key cho lần bấm lại", async () => {
    const { user, dialog, post } = await submitRelease(new ApiError(0, "NETWORK_ERROR", "x"));
    await within(dialog).findByRole("alert");
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(keyOfCall(post.mock.calls, 1)).toBe(keyOfCall(post.mock.calls, 0));
  });

  it("lỗi BE đã LƯU (403) → bấm lại dùng key MỚI (không bị trả lại mãi lỗi cũ)", async () => {
    const { user, dialog, post } = await submitRelease(new ApiError(403, "FORBIDDEN", "x"));
    await within(dialog).findByRole("alert");
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(keyOfCall(post.mock.calls, 1)).not.toBe(keyOfCall(post.mock.calls, 0));
  });

  it("đổi kho giữa hai lần bấm → key mới (không bao giờ thành IDEMPOTENCY_KEY_REUSED vì người dùng sửa form)", async () => {
    const { user, dialog, post } = await submitRelease(new ApiError(409, "LOCK_TIMEOUT", "x"));
    await within(dialog).findByRole("alert");
    await pickSelectOption(user, /Kho xuất hàng/, "HCM01 — Kho TP.HCM");
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(keyOfCall(post.mock.calls, 1)).not.toBe(keyOfCall(post.mock.calls, 0));
  });

  it("thành công → đóng; mở lại + gửi → key mới", async () => {
    const { post } = await submitRelease();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    // mock-get trả lại đơn CONFIRMED nên nút còn: mở lại và gửi lần nữa
    const { user, dialog } = await openReleaseDialog();
    await pickSelectOption(user, /Kho xuất hàng/, "HN01 — Kho Hà Nội");
    await user.click(within(dialog).getByRole("button", { name: "Xuất kho" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[0]?.[0]).toBe(RELEASE_PATH);
    expect(keyOfCall(post.mock.calls, 1)).not.toBe(keyOfCall(post.mock.calls, 0));
  });
});

describe("lỗi 400 theo ô, in-dòng, kho rỗng, ô kho", () => {
  it("fieldErrors.warehouseId (400 VALIDATION_FAILED) → lỗi ngay tại ô Kho xuất hàng, không có khối lý do chung", async () => {
    const { dialog } = await submitRelease(
      new ApiError(400, "VALIDATION_FAILED", "x", { warehouseId: "warehouseId is required" }),
    );
    expect(await within(dialog).findByText("Chọn kho xuất hàng.")).toBeInTheDocument();
    expect(within(dialog).queryByText("Không ra lệnh xuất kho được")).not.toBeInTheDocument();
  });

  it("400 có thêm trường lạ → lỗi ô kho VÀ lý do chung", async () => {
    const { dialog } = await submitRelease(
      new ApiError(400, "VALIDATION_FAILED", "x", { warehouseId: "x", deliveryBatchId: "y" }),
    );
    expect(await within(dialog).findByText("Chọn kho xuất hàng.")).toBeInTheDocument();
    expect(within(dialog).getByText("Không ra lệnh xuất kho được")).toBeInTheDocument();
  });

  it("mô tả chỉ nói đơn nào; không còn gợi ý dòng in / xưởng in", async () => {
    await renderConfirmedScreen();
    const { dialog } = await openReleaseDialog();
    expect(dialog).toHaveTextContent(ORDER_RELEASE_LABELS.description(apiOrder.orderNumber));
    expect(dialog).not.toHaveTextContent("xưởng in");
    expect(dialog).not.toHaveTextContent("dòng in");
  });

  it("danh sách kho rỗng → báo 'Chưa có kho nào đang hoạt động'", async () => {
    await renderConfirmedScreen("CONFIRMED", {}, ORDER_PERMISSION_SETS.warehouseManager, () => ({
      items: [],
    }));
    const { dialog } = await openReleaseDialog();
    expect(await within(dialog).findByText("Chưa có kho nào đang hoạt động.")).toBeInTheDocument();
  });

  it("ô kho bị khoá khi danh sách kho chưa có (lỗi 403) — thông báo thiếu quyền vẫn là phương án dự phòng", async () => {
    await renderConfirmedScreen("CONFIRMED", {}, ORDER_PERMISSION_SETS.warehouseManager, () => {
      throw new ApiError(403, "FORBIDDEN", "x");
    });
    const { dialog } = await openReleaseDialog();
    expect(
      await within(dialog).findByText(/Tài khoản chưa được xem danh sách kho/),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("combobox", { name: /Kho xuất hàng/ })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Xuất kho" })).toBeDisabled();
  });
});
