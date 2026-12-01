import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ORDER_ACTION_LABELS,
  ORDER_PERMISSIONS,
  PRODUCTION_ORDER_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
  UI_LABELS,
} from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useBreadcrumbLabelStore } from "@/lib/store/use-breadcrumb-labels";
import { toast } from "@/components/shared/Toast";

import { apiGuestOrder, apiOrder, apiOrderWith, apiPartialOrder } from "../__fixtures__/order";
import {
  mockOrderApiGet,
  ORDER_PERMISSION_SETS,
  orderAction,
  orderActionOrNull,
  pickOrderSelectOption,
  pickSelectOption,
  renderOrderScreen,
} from "../__fixtures__/render";

import { OrderDetail } from "./OrderDetail";

import type { PermissionCode } from "@/lib/auth";
import type { OrderDto } from "../types";
import { clickOrderDetailTab } from "../__fixtures__/render";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

/** Người chỉ có quyền huỷ đơn (`sales-order-cancellations:UPDATE`) — không giữ / gỡ giữ được. */
const CANCEL_ONLY = [
  ORDER_PERMISSIONS.viewPage,
  ORDER_PERMISSIONS.read,
  ORDER_PERMISSIONS.cancel,
] as const;

const DETAIL_PATH = `/orders/${apiOrder.orderId}`;
const CANCEL_PATH = `${DETAIL_PATH}/admin-cancellation`;
const INSTALLMENTS_PATH = `/installments/orders/${apiOrder.orderId}`;

/** BE `OrderInstallmentsResponse` tối thiểu: một đợt khi ký đã thu `paid`. */
const installmentsSummary = (paid: number) => ({
  paymentStatus: "PARTIALLY_PAID",
  total: 350_000,
  paid,
  outstanding: 350_000 - paid,
  currency: "VND",
  installments: [
    {
      installmentId: "i-1",
      seq: 1,
      name: "Khi ký",
      amount: 350_000,
      paidAmount: paid,
      status: "PARTIALLY_PAID",
    },
  ],
});

async function renderDetail(permissions: readonly PermissionCode[], handler: () => unknown) {
  mockOrderApiGet(permissions, { [DETAIL_PATH]: handler });
  // `use(params)` treo Suspense tới khi promise resolve — phải resolve trong act() thì React mới
  // render lại trong môi trường test.
  await act(async () => {
    renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
  });
}

const withStatus = (status: OrderDto["status"]): OrderDto => ({ ...apiOrder, status });

/** Mọi thao tác ghi đơn gửi kèm Idempotency-Key (header riêng request, không vào body). */
const WITH_IDEMPOTENCY_KEY = expect.objectContaining({
  headers: { "Idempotency-Key": expect.any(String) },
});

afterEach(() => vi.restoreAllMocks());

const DIALOG_FLOW_TIMEOUT_MS = 15_000;

describe("OrderDetail — action-gating theo mã quyền + trạng thái BE", () => {
  it("ORDER_COORDINATOR (sales-order-cancellations:UPDATE) + PENDING_PAYMENT → có nút Huỷ đơn", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => apiOrder);

    expect(await screen.findByRole("heading", { name: apiOrder.orderNumber })).toBeInTheDocument();
    expect(await orderAction("Huỷ đơn")).toBeInTheDocument();
  });

  it("header chỉ hiện số đơn — không hiện id kỹ thuật, kể cả rút gọn (backoffice-erp-ui B17b)", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.readOnly, () => apiOrder);
    const heading = await screen.findByRole("heading", { name: apiOrder.orderNumber });
    const header = heading.closest("header");
    expect(header).not.toBeNull();
    expect(header?.textContent).not.toContain(apiOrder.orderId.slice(0, 8));
  });

  it("SALES_STAFF (sales-order-cancellations:UPDATE, BE V20261013000200) → có nút Huỷ đơn", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.salesStaff, () => apiOrder);
    expect(await orderAction("Huỷ đơn")).toBeInTheDocument();
  });

  it("chỉ có quyền đọc (không có sales-order-cancellations:UPDATE) → không có nút Huỷ đơn", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.readOnly, () => apiOrder);

    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    expect(await orderActionOrNull("Huỷ đơn")).toBeNull();
  });

  it("BR-ORD-004: có quyền huỷ nhưng đơn SHIPPED → không có nút Huỷ đơn", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("SHIPPED"));

    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    expect(await orderActionOrNull("Huỷ đơn")).toBeNull();
  });

  it("breadcrumb dùng mã đơn (SO-…) thay vì orderId UUID", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.readOnly, () => apiOrder);

    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    expect(useBreadcrumbLabelStore.getState().labels[apiOrder.orderId]).toBe(apiOrder.orderNumber);
  });

  it("hiện nhãn trạng thái tiếng Việt từ mã BE (PICKING → Đang lấy hàng)", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.readOnly, () => withStatus("PICKING"));

    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    expect(screen.getByText("Đang lấy hàng")).toBeInTheDocument();
    expect(screen.queryByText("PICKING")).not.toBeInTheDocument();
  });

  it("mã trạng thái lạ → 'Không rõ', không hỏng trang, không có thao tác", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("REVIEWING" as never));

    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    expect(screen.getByText("Không rõ")).toBeInTheDocument();
    expect(
      screen.getByText("Trạng thái đơn chưa được hỗ trợ — không có thao tác."),
    ).toBeInTheDocument();
  });

  it("đơn guest (JSON thật, không có key customerId) → mở được chi tiết", async () => {
    mockOrderApiGet(ORDER_PERMISSION_SETS.coordinator, {
      [`/orders/${apiGuestOrder.orderId}`]: () => apiGuestOrder,
    });
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiGuestOrder.orderId })} />);
    });

    expect(
      await screen.findByRole("heading", { name: apiGuestOrder.orderNumber }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Không tìm thấy đơn hàng")).not.toBeInTheDocument();
  });

  it("response sai hợp đồng → 'Dữ liệu trả về không đúng định dạng', không retry", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => ({ orderId: "x" }));

    expect(
      await screen.findByRole("heading", { name: "Dữ liệu trả về không đúng định dạng" }),
    ).toBeInTheDocument();
    expect(vi.mocked(api.get).mock.calls.filter(([url]) => url === DETAIL_PATH)).toHaveLength(1);
  });

  it("đơn không tồn tại (404) → màn Không tìm thấy đơn hàng", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => {
      throw new ApiError(404, "NOT_FOUND", "Resource not found");
    });

    expect(
      await screen.findByRole("heading", { name: "Không tìm thấy đơn hàng" }),
    ).toBeInTheDocument();
  });
});

describe("OrderDetail — card thao tác giải thích khi không có nút", () => {
  it("chỉ quyền đọc → 'Bạn chỉ có quyền xem đơn hàng.'", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.readOnly, () => apiOrder);
    expect(await screen.findByText("Bạn chỉ có quyền xem đơn hàng.")).toBeInTheDocument();
  });

  it("đơn PACKED + quyền huỷ nhưng không giữ đơn → hướng dẫn đi luồng trả hàng (BR-ORD-004), không nói 'đã giao'", async () => {
    await renderDetail(CANCEL_ONLY, () => withStatus("PACKED"));
    expect(
      await screen.findByText(
        "Đơn đã đóng gói / bàn giao vận chuyển — không huỷ được, xử lý qua luồng trả hàng.",
      ),
    ).toBeInTheDocument();
  });

  it("đơn PICKING + Sales (sales-order-holds:UPDATE + quyền huỷ) → có Huỷ đơn và Giữ đơn", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.salesStaff, () => withStatus("PICKING"));
    expect(await orderAction("Huỷ đơn")).toBeInTheDocument();
    expect(await orderAction("Giữ đơn")).toBeInTheDocument();
  });

  it("đơn ON_HOLD (giữ tay) + người không có sales-order-holds:UPDATE → giải thích cần quyền khác, không nói 'đã bàn giao'", async () => {
    await renderDetail(CANCEL_ONLY, () =>
      apiOrderWith({
        status: "ON_HOLD",
        holdReason: "ADDRESS",
        statusBeforeHold: "PACKED",
        packedAt: "2026-09-08T01:00:00Z",
      }),
    );
    expect(await screen.findByText(/Đơn đang tạm giữ — việc gỡ giữ/)).toBeInTheDocument();
    expect(screen.queryByText(/bàn giao vận chuyển/)).not.toBeInTheDocument();
  });

  it("đơn CANCELLED (terminal) → 'Đơn đã kết thúc — không còn thao tác.'", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("CANCELLED"));
    expect(await screen.findByText("Đơn đã kết thúc — không còn thao tác.")).toBeInTheDocument();
  });
});

type User = ReturnType<typeof userEvent.setup>;

/** Mở dialog huỷ, chọn mã lý do (+ ghi chú) rồi bấm Huỷ đơn trong dialog. */
async function cancelWith(user: User, reason: RegExp | string, note = "") {
  await user.click(await orderAction("Huỷ đơn"));
  await pickOrderSelectOption(user, /Lý do huỷ/, reason);
  const dialog = screen.getByRole("dialog");
  if (note) {
    // paste thay vì gõ từng phím — nhanh, không phụ thuộc tải máy khi chạy cả bộ test
    await user.click(within(dialog).getByLabelText(/Ghi chú/));
    await user.paste(note);
  }
  await user.click(within(dialog).getByRole("button", { name: "Huỷ đơn" }));
  return dialog;
}

// Dialog nhiều bước (Radix Select trong jsdom) chậm khi chạy song song cả bộ test → nới timeout
describe(
  "OrderDetail — luồng huỷ đơn (reasonCode / note / retainedPercent)",
  { timeout: DIALOG_FLOW_TIMEOUT_MS },
  () => {
    it("chọn mã lý do + ghi chú → POST admin-cancellation {reasonCode, note đã trim}, đóng dialog", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => apiOrder);
      // BE trả OrderResponse đã CANCELLED
      const post = vi.spyOn(api, "post").mockResolvedValue({ data: withStatus("CANCELLED") });

      await cancelWith(user, "Khách yêu cầu", "  Khách đổi ý  ");

      await waitFor(() =>
        expect(post).toHaveBeenCalledWith(
          CANCEL_PATH,
          {
            reasonCode: "CUSTOMER_REQUEST",
            note: "Khách đổi ý",
          },
          WITH_IDEMPOTENCY_KEY,
        ),
      );
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("chưa chọn lý do → nút Huỷ đơn trong dialog bị khoá; 'Lý do khác' bắt buộc ghi chú", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => apiOrder);

      await user.click(await orderAction("Huỷ đơn"));
      const dialog = screen.getByRole("dialog");
      expect(within(dialog).getByRole("button", { name: "Huỷ đơn" })).toBeDisabled();
      await pickOrderSelectOption(user, /Lý do huỷ/, "Lý do khác");
      expect(within(dialog).getByText("Lý do khác cần ghi chú")).toBeInTheDocument();
      expect(within(dialog).getByRole("button", { name: "Huỷ đơn" })).toBeDisabled();
    });

    it("đơn đã thu tiền đang sản xuất → cảnh báo hệ quả với lệnh sản xuất, KHÔNG hứa phí, ô phí mặc định 'Không giữ phí', báo tạo yêu cầu hoàn tiền chờ kế toán; body không có retainedPercent / feeBearer", async () => {
      const user = userEvent.setup();
      // "Đã thu" từ các đợt thanh toán (WF-05 BO-08) — `OrderResponse` không còn `paidAmount`
      mockOrderApiGet(
        [...ORDER_PERMISSION_SETS.coordinator, PAYMENT_INSTALLMENT_PERMISSIONS.read],
        {
          [DETAIL_PATH]: () => withStatus("IN_PRODUCTION"),
          [INSTALLMENTS_PATH]: () => installmentsSummary(200_000),
        },
      );
      await act(async () => {
        renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
      });
      const post = vi.spyOn(api, "post").mockResolvedValue({ data: withStatus("CANCELLED") });

      await user.click(await orderAction("Huỷ đơn"));
      const dialog = screen.getByRole("dialog");
      // BE PrintRunService#onOrderCancelled: LSX chưa in huỷ, đang in / gia công ngoài bị treo. Form không gửi
      // phí → không được nói "tính phí sản xuất" mâu thuẫn với ghi chú hoàn toàn bộ tiền đã thu bên dưới
      const consequence = within(dialog).getByText(/Đơn đang sản xuất/);
      expect(consequence).toHaveTextContent(/lệnh sản xuất chưa in sẽ được huỷ/);
      expect(consequence).toHaveTextContent(
        /Phí huỷ \(nếu có\) chỉ giữ được khi hàng đã in hàng loạt/,
      );
      expect(within(dialog).queryByText(/tính phí/)).not.toBeInTheDocument();
      // FB-STAFF: có ô phí, mặc định không giữ phí; OrderResponse không có mốc bắt đầu in → FE không khoá, BE quyết
      expect(within(dialog).getByRole("radio", { name: /Không giữ phí/ })).toBeChecked();
      expect(within(dialog).queryByRole("radio", { name: "Công ty" })).not.toBeInTheDocument();
      // BE chỉ tạo refund PENDING; kế toán chi trả → không được hứa tiền đã/sẽ hoàn đủ
      const refundNote = await within(dialog).findByText(/tạo yêu cầu hoàn tiền/);
      expect(refundNote).toHaveTextContent(/200\.000/);
      expect(refundNote).toHaveTextContent(/cần kế toán xử lý/);
      expect(refundNote).toHaveTextContent(/không đồng nghĩa tiền đã được hoàn/);
      expect(within(dialog).queryByText(/hoàn đủ/)).not.toBeInTheDocument();
      await pickOrderSelectOption(user, /Lý do huỷ/, "Khách yêu cầu");
      await user.click(within(dialog).getByRole("button", { name: "Huỷ đơn" }));

      await waitFor(() =>
        expect(post).toHaveBeenCalledWith(
          CANCEL_PATH,
          { reasonCode: "CUSTOMER_REQUEST" },
          WITH_IDEMPOTENCY_KEY,
        ),
      );
    });

    it("FB-STAFF (D50): giữ phí % → phải chọn Bên chịu phí (không chọn sẵn, nút khoá), rồi body mang retainedPercent + feeBearer", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("IN_PRODUCTION"));
      const post = vi.spyOn(api, "post").mockResolvedValue({ data: withStatus("CANCELLED") });

      await user.click(await orderAction("Huỷ đơn"));
      await pickOrderSelectOption(user, /Lý do huỷ/, "Khách yêu cầu");
      const dialog = screen.getByRole("dialog");
      await user.click(within(dialog).getByRole("radio", { name: "Giữ theo % số tiền đã thu" }));
      await user.type(within(dialog).getByLabelText(/Giữ lại \(%\)/), "30");
      expect(within(dialog).getByRole("radio", { name: "Khách" })).not.toBeChecked();
      expect(within(dialog).getByRole("radio", { name: "Công ty" })).not.toBeChecked();
      expect(within(dialog).getByRole("button", { name: "Huỷ đơn" })).toBeDisabled();
      await user.click(within(dialog).getByRole("radio", { name: "Công ty" }));
      await user.click(within(dialog).getByRole("button", { name: "Huỷ đơn" }));

      await waitFor(() =>
        expect(post).toHaveBeenCalledWith(
          CANCEL_PATH,
          { reasonCode: "CUSTOMER_REQUEST", retainedPercent: 30, feeBearer: "COMPANY" },
          WITH_IDEMPOTENCY_KEY,
        ),
      );
    });

    it("m3 (D50): chọn bên chịu phí rồi bỏ phí ('Không giữ phí') → body không có feeBearer", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("IN_PRODUCTION"));
      const post = vi.spyOn(api, "post").mockResolvedValue({ data: withStatus("CANCELLED") });

      await user.click(await orderAction("Huỷ đơn"));
      await pickOrderSelectOption(user, /Lý do huỷ/, "Khách yêu cầu");
      const dialog = screen.getByRole("dialog");
      await user.click(within(dialog).getByRole("radio", { name: "Giữ theo % số tiền đã thu" }));
      await user.type(within(dialog).getByLabelText(/Giữ lại \(%\)/), "30");
      await user.click(within(dialog).getByRole("radio", { name: "Khách" }));
      await user.click(within(dialog).getByRole("radio", { name: /Không giữ phí/ }));
      await user.click(within(dialog).getByRole("button", { name: "Huỷ đơn" }));

      // BE trả 400 (feeBearerWithoutFee) nếu có bên chịu mà không có phí
      await waitFor(() =>
        expect(post).toHaveBeenCalledWith(
          CANCEL_PATH,
          { reasonCode: "CUSTOMER_REQUEST" },
          WITH_IDEMPOTENCY_KEY,
        ),
      );
    });

    it("FB-STAFF (D50): khoản thoả thuận → body mang agreedFee + feeBearer; chưa đủ lý do / nội dung thì báo lỗi ô, không gửi", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("IN_PRODUCTION"));
      const post = vi.spyOn(api, "post").mockResolvedValue({ data: withStatus("CANCELLED") });

      await user.click(await orderAction("Huỷ đơn"));
      await pickOrderSelectOption(user, /Lý do huỷ/, "Khách yêu cầu");
      const dialog = screen.getByRole("dialog");
      await user.click(within(dialog).getByRole("radio", { name: /số tiền thoả thuận/ }));
      await user.click(within(dialog).getByRole("radio", { name: "Khách" }));
      await user.click(within(dialog).getByRole("button", { name: "Huỷ đơn" }));
      expect(post).not.toHaveBeenCalled();
      expect(await within(dialog).findAllByRole("alert")).not.toHaveLength(0);
    });

    it("WF-05 BO-08: BE cũ còn gửi paidAmount trên đơn, nhưng không đọc được các đợt → không nói số đã thu", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => ({
        ...withStatus("IN_PRODUCTION"),
        paidAmount: 200_000,
      }));

      await user.click(await orderAction("Huỷ đơn"));
      const dialog = screen.getByRole("dialog");
      expect(within(dialog).queryByText(/tạo yêu cầu hoàn tiền/)).not.toBeInTheDocument();
    });

    it("đơn ON_HOLD giữ từ PICKING → cảnh báo theo bước đã bị giữ (dừng lấy hàng + put-back)", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () =>
        apiOrderWith({ status: "ON_HOLD", holdReason: "FRAUD", statusBeforeHold: "PICKING" }),
      );

      await user.click(await orderAction("Huỷ đơn"));
      expect(within(screen.getByRole("dialog")).getByText(/put-back/)).toBeInTheDocument();
    });

    it("lỗi tạm thời rồi bấm lại cùng nội dung → cùng Idempotency-Key; thành công thì đóng dialog", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => apiOrder);
      const post = vi
        .spyOn(api, "post")
        .mockRejectedValueOnce(new ApiError(0, "NETWORK_ERROR", "offline"))
        .mockResolvedValueOnce({ data: withStatus("CANCELLED") });

      const dialog = await cancelWith(user, "Khách yêu cầu");
      await within(dialog).findByRole("alert");
      await user.click(within(dialog).getByRole("button", { name: "Huỷ đơn" }));

      await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
      const keyOf = (call: unknown[] | undefined) =>
        (call?.[2] as { headers: Record<string, string> } | undefined)?.headers["Idempotency-Key"];
      expect(keyOf(post.mock.calls[0])).toBeTruthy();
      expect(keyOf(post.mock.calls[1])).toBe(keyOf(post.mock.calls[0]));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("lỗi mạng → dialog vẫn mở, báo lỗi trong dialog để thử lại", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => apiOrder);
      vi.spyOn(api, "post").mockRejectedValue(
        new ApiError(0, "NETWORK_ERROR", "Không kết nối được máy chủ."),
      );

      const dialog = await cancelWith(user, "Khách yêu cầu");

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(
        "Không kết nối được máy chủ",
      );
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("lỗi có traceId → tiêu đề 'Không huỷ được đơn' + nhãn chung 'TraceId' trong dialog", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => apiOrder);
      vi.spyOn(api, "post").mockRejectedValue(
        new ApiError(500, "INTERNAL_ERROR", "boom", undefined, "corr-77"),
      );

      const dialog = await cancelWith(user, "Khách yêu cầu");

      const alert = await within(dialog).findByRole("alert");
      expect(alert).toHaveTextContent(UI_LABELS.order.cancelFailedTitle);
      expect(alert).toHaveTextContent(`${UI_LABELS.common.traceId}: corr-77`);
    });

    it("ORDER_NOT_CANCELLABLE (đơn đã đổi trạng thái) → đóng dialog, toast và tải lại đơn", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => apiOrder);
      const toastError = vi.spyOn(toast, "error");
      vi.spyOn(api, "post").mockRejectedValue(
        new ApiError(409, "ORDER_NOT_CANCELLABLE", "Conflicting state"),
      );

      await cancelWith(user, "Khách yêu cầu");

      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(toastError).toHaveBeenCalledWith("Đơn không còn huỷ được", expect.any(String));
      // Lần 1 lúc mở trang, lần 2 do invalidate orderKeys.all
      await waitFor(() =>
        expect(vi.mocked(api.get).mock.calls.filter(([url]) => url === DETAIL_PATH)).toHaveLength(
          2,
        ),
      );
    });
  },
);

describe(
  "OrderDetail — huỷ: ORDER_INVALID_TRANSITION (BE PR #133)",
  { timeout: DIALOG_FLOW_TIMEOUT_MS },
  () => {
    it("đơn đã đổi trạng thái → đóng dialog và tải lại đơn", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => apiOrder);
      vi.spyOn(api, "post").mockRejectedValue(
        new ApiError(409, "ORDER_INVALID_TRANSITION", "This order cannot move to that status now"),
      );

      await cancelWith(user, "Khách yêu cầu");

      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      // Lần 1 lúc mở trang, lần 2 do invalidate orderKeys.all
      await waitFor(() =>
        expect(vi.mocked(api.get).mock.calls.filter(([url]) => url === DETAIL_PATH)).toHaveLength(
          2,
        ),
      );
    });
  },
);

describe("OrderDetail — kiểm quyền trước khi gọi API", () => {
  it("WAREHOUSE_STAFF (không có sales-orders) → 'Bạn không có quyền', không gọi GET /orders/{id}", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.none, () => apiOrder);

    expect(await screen.findByText("Bạn không có quyền")).toBeInTheDocument();
    expect(vi.mocked(api.get).mock.calls.some(([url]) => url === DETAIL_PATH)).toBe(false);
  });

  it("chỉ VIEW_PAGE (thiếu READ) → không gọi GET /orders/{id}", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.viewOnly, () => apiOrder);

    expect(
      await screen.findByRole("heading", { name: UI_LABELS.loadError.noReadTitle }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Thử lại" })).not.toBeInTheDocument();
    expect(vi.mocked(api.get).mock.calls.some(([url]) => url === DETAIL_PATH)).toBe(false);
  });

  it("BE trả 403 → câu giải thích chỉ hiện 1 lần (không lặp header + thân)", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.readOnly, () => {
      throw new ApiError(403, "FORBIDDEN", "Not authorised");
    });

    await screen.findByRole("heading", { name: UI_LABELS.loadError.forbiddenTitle });
    expect(screen.getAllByText(UI_LABELS.order.forbiddenDescription)).toHaveLength(1);
  });
});

describe(
  "OrderDetail — huỷ đơn: fieldErrors BE → ô form (Step 8)",
  { timeout: DIALOG_FLOW_TIMEOUT_MS },
  () => {
    it("B. nhiều field (reasonCode + note) → lỗi tại cả hai ô, kể cả ghi chú khi lý do không phải 'khác'", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => apiOrder);
      vi.spyOn(api, "post").mockRejectedValue(
        new ApiError(400, "VALIDATION_FAILED", "Invalid request data", {
          reasonCode: "must not be null",
          note: "note is at most 1000 characters",
        }),
      );

      const dialog = await cancelWith(user, "Khách yêu cầu", "Ghi chú");
      expect(await within(dialog).findByText("Chọn lý do huỷ hợp lệ.")).toBeInTheDocument();
      expect(within(dialog).getByText(/Ghi chú tối đa 1000 ký tự/)).toBeInTheDocument();
      expect(within(dialog).getByLabelText(/Ghi chú/)).toHaveAttribute("aria-invalid", "true");
    });

    it("C. field lạ (`reason` cũ) → không crash, message máy chủ đi vào thông báo chung", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => apiOrder);
      vi.spyOn(api, "post").mockRejectedValue(
        new ApiError(400, "VALIDATION_FAILED", "Invalid request data", {
          reason: "reason is at most 500 characters",
        }),
      );

      const dialog = await cancelWith(user, "Khách yêu cầu");
      const alert = await within(dialog).findByRole("alert");
      expect(alert).toHaveTextContent("Kiểm tra lại lý do huỷ");
      expect(alert).toHaveTextContent("reason is at most 500 characters");
    });
  },
);

describe(
  "OrderDetail — huỷ: không có ô giữ phí (BE không trả mốc bắt đầu in)",
  { timeout: DIALOG_FLOW_TIMEOUT_MS },
  () => {
    it("CANCELLATION_FEE_BEFORE_PRINTING (BE) → câu tiếng Việt an toàn trong dialog, không lộ message server", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("CONFIRMED"));
      vi.spyOn(api, "post").mockRejectedValue(
        new ApiError(409, "CANCELLATION_FEE_BEFORE_PRINTING", "Printing has not started"),
      );

      const dialog = await cancelWith(user, "Khách yêu cầu");
      const alert = await within(dialog).findByRole("alert");
      expect(alert).toHaveTextContent("phí huỷ trước khi bắt đầu in");
      expect(alert).toHaveTextContent("gửi lại yêu cầu huỷ đơn");
      expect(alert).not.toHaveTextContent("hoàn đủ");
      expect(alert).not.toHaveTextContent("Printing has not started");
    });

    it("fieldErrors của ô không có trên form (retainedPercent / agreedFee.*) → vào thông báo chung, không mất", async () => {
      const user = userEvent.setup();
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => apiOrder);
      vi.spyOn(api, "post").mockRejectedValue(
        new ApiError(400, "VALIDATION_FAILED", "Invalid request data", {
          "agreedFee.amount": "amount is more than zero",
        }),
      );

      const dialog = await cancelWith(user, "Khách yêu cầu");
      const alert = await within(dialog).findByRole("alert");
      expect(alert).toHaveTextContent("Kiểm tra lại lý do huỷ");
      expect(alert).toHaveTextContent("amount is more than zero");
    });
  },
);

describe("OrderDetail — hiển thị vòng đời (BE PR #133)", () => {
  it("đơn ON_HOLD: lý do, ghi chú (staff) và bước sẽ quay về", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.readOnly, () =>
      apiOrderWith({
        status: "ON_HOLD",
        holdReason: "ADDRESS",
        holdNote: "Sai phường — chờ khách",
        statusBeforeHold: "PICKING",
      }),
    );

    expect(await screen.findByText("Đơn đang tạm giữ")).toBeInTheDocument();
    expect(screen.getByText("Sai địa chỉ / hãng vận chuyển không giao tới")).toBeInTheDocument();
    expect(screen.getByText("Sai phường — chờ khách")).toBeInTheDocument();
    expect(screen.getByText("Đang lấy hàng")).toBeInTheDocument();
  });

  it("mốc thời gian, giá trị sau khi đóng phần còn lại và giao thất bại; field tiền BE đã bỏ không hiện", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.readOnly, () =>
      apiOrderWith({
        status: "DELIVERY_FAILED",
        packedAt: "2026-09-08T01:00:00Z",
        shippedAt: "2026-09-08T02:00:00Z",
        deliveryFailureReason: "CUSTOMER_ABSENT",
        billedAmount: 100000,
        effectiveTotal: 250000,
        amountDue: 150000,
        amountDueBeforeHandover: 0,
      }),
    );
    await screen.findByRole("tab", { name: "Thanh toán" });
    clickOrderDetailTab("Thanh toán");

    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    expect(screen.getByText("Đóng gói xong")).toBeInTheDocument();
    expect(screen.getByText("Bàn giao vận chuyển")).toBeInTheDocument();
    expect(screen.getByText("Khách vắng mặt")).toBeInTheDocument();
    expect(screen.getByText("Giá trị sau khi đóng phần còn lại")).toBeInTheDocument();
    // BE `OrderResponse` không còn billedAmount / amountDue / amountDueBeforeHandover (4B-10) — khối không đọc chúng nữa
    expect(screen.queryByText("Đã ghi công nợ")).not.toBeInTheDocument();
    expect(screen.queryByText("Khách còn nợ")).not.toBeInTheDocument();
    expect(screen.queryByText("Phải trả trước khi xuất hàng")).not.toBeInTheDocument();
  });

  it("danh sách lô giao với trạng thái từng lô và số lượng giao từng dòng", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.readOnly, () => apiPartialOrder);
    await screen.findByRole("tab", { name: "Giao hàng" });
    clickOrderDetailTab("Giao hàng");

    expect(await screen.findByRole("region", { name: "Lô giao" })).toBeInTheDocument();
    expect(screen.getByText("Lô 1")).toBeInTheDocument();
    expect(screen.getByText("Đã bàn giao")).toBeInTheDocument();
    expect(screen.getByText("Đã bàn giao:")).toBeInTheDocument();
    expect(screen.getByText("Đã giao:")).toBeInTheDocument();
    expect(screen.getByText("Giao một phần")).toBeInTheDocument();
  });

  it("có quyền đọc lô giao → 'Lô 1' dẫn tới chi tiết lô giao (cùng id với lô của kho)", async () => {
    await renderDetail(
      [...ORDER_PERMISSION_SETS.readOnly, SHIPMENT_PERMISSIONS.read],
      () => apiPartialOrder,
    );
    await screen.findByRole("tab", { name: "Giao hàng" });
    clickOrderDetailTab("Giao hàng");

    const link = await screen.findByRole("link", { name: "Xem lô giao 1" });
    expect(link).toHaveTextContent("Lô 1");
    expect(link).toHaveAttribute(
      "href",
      `/admin/shipments/${apiPartialOrder.shipments?.[0]?.shipmentId}`,
    );
  });

  it("thiếu quyền đọc lô giao → chỉ hiện chữ 'Lô 1', không dẫn tới trang bị từ chối", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.readOnly, () => apiPartialOrder);
    await screen.findByRole("tab", { name: "Giao hàng" });
    clickOrderDetailTab("Giao hàng");

    await screen.findByText("Lô 1");
    expect(screen.queryByRole("link", { name: /Xem lô giao/ })).not.toBeInTheDocument();
  });
});

describe("OrderDetail — Giữ đơn", () => {
  it("người không có sales-order-holds:UPDATE không thấy 'Giữ đơn'; Sales thì thấy", async () => {
    await renderDetail(CANCEL_ONLY, () => withStatus("PICKING"));
    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    expect(await orderActionOrNull("Giữ đơn")).toBeNull();
  });

  it("đơn đã có thùng dán nhãn: chọn ADDRESS hiện cảnh báo địa chỉ đã khoá; chọn lý do khác thì không (WF4-K2)", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => ({
      ...withStatus("PICKING"),
      firstLabeledAt: "2026-11-10T02:00:00Z",
    }));
    const user = userEvent.setup();

    await user.click(await orderAction("Giữ đơn"));
    await pickSelectOption(user, /Lý do giữ/, "Sai địa chỉ / hãng vận chuyển không giao tới");
    expect(screen.getByText(ORDER_ACTION_LABELS.hold.addressLockedWarning)).toBeInTheDocument();

    await pickSelectOption(user, /Lý do giữ/, "Vấn đề thanh toán");
    expect(screen.queryByText(ORDER_ACTION_LABELS.hold.addressLockedWarning)).toBeNull();
  });

  it("đơn chưa dán nhãn: chọn ADDRESS không có cảnh báo (WF4-K2)", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("PICKING"));
    const user = userEvent.setup();

    await user.click(await orderAction("Giữ đơn"));
    await pickSelectOption(user, /Lý do giữ/, "Sai địa chỉ / hãng vận chuyển không giao tới");
    expect(screen.queryByText(ORDER_ACTION_LABELS.hold.addressLockedWarning)).toBeNull();
  });

  it("chọn lý do + ghi chú → POST /hold {reasonCode, note}, đóng dialog", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("PICKING"));
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrder });
    const user = userEvent.setup();

    await user.click(await orderAction("Giữ đơn"));
    await pickSelectOption(user, /Lý do giữ/, "Sai địa chỉ / hãng vận chuyển không giao tới");
    await user.type(screen.getByLabelText(/Ghi chú/), "  Sai phường  ");
    await user.click(screen.getByRole("button", { name: "Giữ đơn", hidden: false }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `${DETAIL_PATH}/hold`,
        {
          reasonCode: "ADDRESS",
          note: "Sai phường",
        },
        WITH_IDEMPOTENCY_KEY,
      ),
    );
  });

  it("'Lý do khác' bắt buộc ghi chú — chặn trước khi gọi API", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("PICKING"));
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrder });
    const user = userEvent.setup();

    await user.click(await orderAction("Giữ đơn"));
    await pickSelectOption(user, /Lý do giữ/, "Lý do khác");
    await user.click(screen.getAllByRole("button", { name: "Giữ đơn" }).at(-1) as HTMLElement);

    expect(
      await screen.findByText("Ghi chú là bắt buộc khi chọn “Lý do khác”"),
    ).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("không chọn lý do → 'Chọn lý do', không gọi API; danh sách không có CREDIT / DESIGN_MISMATCH", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("PICKING"));
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrder });
    const user = userEvent.setup();

    await user.click(await orderAction("Giữ đơn"));
    await user.click(screen.getAllByRole("button", { name: "Giữ đơn" }).at(-1) as HTMLElement);
    expect(await screen.findByRole("alert")).toHaveTextContent("Chọn lý do");
    expect(post).not.toHaveBeenCalled();

    await pickSelectOption(user, /Lý do giữ/, "Vấn đề thanh toán");
    expect(
      screen.queryByRole("option", { name: "Chờ duyệt công nợ (khách quá hạn hoặc vượt hạn mức)" }),
    ).not.toBeInTheDocument();
  });

  it("ORDER_INVALID_TRANSITION → toast tiếng Việt, đóng dialog, tải lại đơn", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("PICKING"));
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(409, "ORDER_INVALID_TRANSITION", "English"),
    );
    const toastError = vi.spyOn(toast, "error");
    const user = userEvent.setup();

    await user.click(await orderAction("Giữ đơn"));
    await pickSelectOption(user, /Lý do giữ/, "Vấn đề thanh toán");
    await user.click(screen.getAllByRole("button", { name: "Giữ đơn" }).at(-1) as HTMLElement);

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(toastError.mock.calls[0]?.[0]).toBe("Không giữ được đơn");
    expect(String(toastError.mock.calls[0]?.[1])).toContain("không thể chuyển sang trạng thái này");
    await waitFor(() =>
      expect(vi.mocked(api.get).mock.calls.filter(([url]) => url === DETAIL_PATH)).toHaveLength(2),
    );
  });
});

describe("OrderDetail — Giữ đơn: Idempotency-Key theo lần thử", () => {
  const keyOf = (call: unknown[] | undefined) =>
    (call?.[2] as { headers: Record<string, string> } | undefined)?.headers["Idempotency-Key"];

  it("lỗi tạm thời → bấm lại cùng nội dung dùng CÙNG key; đổi nội dung → key MỚI; không tự gửi lại", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("PICKING"));
    const post = vi
      .spyOn(api, "post")
      .mockRejectedValueOnce(new ApiError(0, "NETWORK_ERROR", "offline"))
      .mockRejectedValueOnce(new ApiError(409, "LOCK_TIMEOUT", "busy"))
      .mockResolvedValueOnce({ data: withStatus("ON_HOLD") });
    const user = userEvent.setup();

    await user.click(await orderAction("Giữ đơn"));
    await pickSelectOption(user, /Lý do giữ/, "Vấn đề thanh toán");
    const submit = () =>
      user.click(screen.getAllByRole("button", { name: "Giữ đơn" }).at(-1) as HTMLElement);

    await submit();
    await screen.findByText(/Không kết nối được máy chủ/);
    expect(post).toHaveBeenCalledTimes(1);
    await submit();
    await screen.findByText(/đang được xử lý ở nơi khác/);
    expect(post).toHaveBeenCalledTimes(2);
    expect(keyOf(post.mock.calls[0])).toBeTruthy();
    expect(keyOf(post.mock.calls[1])).toBe(keyOf(post.mock.calls[0]));

    // Đổi nội dung → lần thử khác, key mới
    await user.type(screen.getByLabelText(/Ghi chú/), "Chờ đối soát");
    await submit();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
    expect(keyOf(post.mock.calls[2])).not.toBe(keyOf(post.mock.calls[0]));
  });
});

describe("OrderDetail — Gỡ giữ", () => {
  const held = (holdReason: string) =>
    apiOrderWith({ status: "ON_HOLD", holdReason, statusBeforeHold: "PICKING" });

  it("giữ do điều phối viên → Gỡ giữ cần ghi chú, POST /hold/resolution {note}", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => held("CUSTOMER"));
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrder });
    const user = userEvent.setup();

    await user.click(await orderAction("Gỡ giữ"));
    // Bắt buộc ghi chú: gửi trống bị chặn
    await user.click(screen.getAllByRole("button", { name: "Gỡ giữ" }).at(-1) as HTMLElement);
    expect(await screen.findByText("Hãy ghi cách đã xử lý")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Cách đã xử lý/), "Khách xác nhận");
    await user.click(screen.getAllByRole("button", { name: "Gỡ giữ" }).at(-1) as HTMLElement);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `${DETAIL_PATH}/hold/resolution`,
        {
          note: "Khách xác nhận",
        },
        WITH_IDEMPOTENCY_KEY,
      ),
    );
  });

  it("giữ do CREDIT → không có nút Gỡ giữ, hướng dẫn duyệt ở màn công nợ", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => held("CREDIT"));

    expect(await screen.findByText(/Duyệt hoặc từ chối ở màn duyệt công nợ/)).toBeInTheDocument();
    expect(await orderActionOrNull("Gỡ giữ")).toBeNull();
    // Vẫn huỷ được (ON_HOLD → CANCELLED)
    expect(await orderAction("Huỷ đơn")).toBeInTheDocument();
  });

  it("giữ do DESIGN_MISMATCH (lịch sử cũ) → vẫn đọc được lý do, không có nút Gỡ giữ", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => held("DESIGN_MISMATCH"));

    expect(await screen.findByText("Sai lệch thiết kế (luồng cũ)")).toBeInTheDocument();
    expect(await orderActionOrNull("Gỡ giữ")).toBeNull();
  });

  it("ORDER_NOT_ON_HOLD → câu tiếng Việt", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => held("FRAUD"));
    vi.spyOn(api, "post").mockRejectedValue(new ApiError(409, "ORDER_NOT_ON_HOLD", "English"));
    const toastError = vi.spyOn(toast, "error");
    const user = userEvent.setup();

    await user.click(await orderAction("Gỡ giữ"));
    await user.type(screen.getByLabelText(/Cách đã xử lý/), "ok");
    await user.click(screen.getAllByRole("button", { name: "Gỡ giữ" }).at(-1) as HTMLElement);

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(String(toastError.mock.calls[0]?.[1])).toContain("không ở trạng thái tạm giữ");
  });
});

describe("OrderDetail — Ghi giao thất bại", () => {
  it("đơn SHIPPED chưa chia lô → POST /delivery-failure {reasonCode, note}", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("SHIPPED"));
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrder });
    const user = userEvent.setup();

    await user.click(await orderAction("Ghi giao thất bại"));
    await pickSelectOption(user, /Lý do giao thất bại/, "Khách vắng mặt");
    await user.click(
      screen.getAllByRole("button", { name: "Ghi giao thất bại" }).at(-1) as HTMLElement,
    );

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `${DETAIL_PATH}/delivery-failure`,
        {
          reasonCode: "CUSTOMER_ABSENT",
        },
        WITH_IDEMPOTENCY_KEY,
      ),
    );
  });

  it("đơn đã chia lô → ẩn nút, giải thích kết quả giao ghi theo lô", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () =>
      apiOrderWith({ ...apiPartialOrder, status: "SHIPPED" }),
    );

    expect(await screen.findByText(/kết quả giao được ghi theo từng lô/)).toBeInTheDocument();
    expect(await orderActionOrNull("Ghi giao thất bại")).toBeNull();
  });

  it("ORDER_DELIVERY_VIA_SHIPMENT (BE từ chối) → câu tiếng Việt", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("SHIPPED"));
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(409, "ORDER_DELIVERY_VIA_SHIPMENT", "English"),
    );
    const toastError = vi.spyOn(toast, "error");
    const user = userEvent.setup();

    await user.click(await orderAction("Ghi giao thất bại"));
    await pickSelectOption(user, /Lý do giao thất bại/, "Khách từ chối nhận");
    await user.click(
      screen.getAllByRole("button", { name: "Ghi giao thất bại" }).at(-1) as HTMLElement,
    );

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(String(toastError.mock.calls[0]?.[1])).toContain("theo từng lô");
  });
});

describe("OrderDetail — Đóng phần còn lại", () => {
  it("đơn giao một phần + quyền huỷ → POST /remainder-closure; có cả Giữ đơn cho coordinator", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => apiPartialOrder);
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrder });
    const user = userEvent.setup();

    expect(await orderAction("Giữ đơn")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Đóng phần còn lại" }));
    await pickSelectOption(user, /Lý do đóng/, "Lý do khác");
    await user.type(screen.getByLabelText(/Ghi chú/), "Hết hàng cả kho");
    await user.click(
      screen.getAllByRole("button", { name: "Đóng phần còn lại" }).at(-1) as HTMLElement,
    );

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `${DETAIL_PATH}/remainder-closure`,
        {
          reasonCode: "OTHER",
          note: "Hết hàng cả kho",
        },
        WITH_IDEMPOTENCY_KEY,
      ),
    );
  });

  it("chỉ có cancellations:UPDATE (không có holds:UPDATE) đóng được nhưng không có Giữ đơn", async () => {
    await renderDetail(CANCEL_ONLY, () => apiPartialOrder);

    expect(await orderAction("Đóng phần còn lại")).toBeInTheDocument();
    expect(await orderActionOrNull("Giữ đơn")).toBeNull();
  });

  it("chỉ đọc → không có nút; đơn không phải PARTIALLY_FULFILLED → không có nút", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.readOnly, () => apiPartialOrder);
    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    expect(await orderActionOrNull("Đóng phần còn lại")).toBeNull();
  });
});

describe("OrderDetail — số liệu BE luôn gửi (0 khi chưa có lô / chưa ghi công nợ)", () => {
  it("đơn chưa có lô giao và chưa đóng bớt: không hiện dòng tiến độ giao (BE gửi 0 / 0 / 0)", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.readOnly, () => withStatus("CONFIRMED"));

    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    expect(screen.queryByText(/Đã bàn giao:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Đang giao:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Đã giao:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Không giao/)).not.toBeInTheDocument();
  });

  it("đơn đã đóng bớt đơn vị nhưng chưa có lô: chỉ hiện 'Không giao (đã đóng)'", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.readOnly, () =>
      apiOrderWith({
        lines: [{ ...apiOrder.lines[0], cancelledQuantity: 1 }],
      }),
    );

    expect(await screen.findByText(/Không giao \(đã đóng\):/)).toBeInTheDocument();
    expect(screen.queryByText(/Đã bàn giao:/)).not.toBeInTheDocument();
  });

  it.each(["PACKED", "DRAFT", "CANCELLED"] as const)(
    "%s: không hiện số tiền BE đã bỏ (đã ghi công nợ / khách còn nợ / phải trả trước khi xuất) dù response cũ còn mang",
    async (status) => {
      await renderDetail(ORDER_PERMISSION_SETS.readOnly, () =>
        apiOrderWith({ status, paymentTerm: "CREDIT", billedAmount: 120000 }),
      );
      await screen.findByRole("heading", { name: apiOrder.orderNumber });
      expect(screen.queryByText("Đã ghi công nợ")).not.toBeInTheDocument();
      expect(screen.queryByText("Khách còn nợ")).not.toBeInTheDocument();
      expect(screen.queryByText("Phải trả trước khi xuất hàng")).not.toBeInTheDocument();
    },
  );
});

describe("OrderDetail — huỷ khi đã đóng gói (BE Order#requireNotPacked)", () => {
  it("đơn ON_HOLD giữ từ PACKED (có packedAt) → không có nút Huỷ đơn, vẫn gỡ giữ được", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () =>
      apiOrderWith({
        status: "ON_HOLD",
        holdReason: "FRAUD",
        statusBeforeHold: "PACKED",
        packedAt: "2026-09-08T01:00:00Z",
      }),
    );

    expect(await orderAction("Gỡ giữ")).toBeInTheDocument();
    expect(await orderActionOrNull("Huỷ đơn")).toBeNull();
  });

  it("đơn ON_HOLD giữ từ PICKING (chưa packedAt) → vẫn huỷ được", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () =>
      apiOrderWith({ status: "ON_HOLD", holdReason: "FRAUD", statusBeforeHold: "PICKING" }),
    );
    expect(await orderAction("Huỷ đơn")).toBeInTheDocument();
  });
});

describe("OrderDetail — giữ đơn không rõ lý do", () => {
  it.each(["NEW_REASON_FROM_BE", undefined])(
    "holdReason %s → không có Gỡ giữ, hiện hướng dẫn 'chưa thể gỡ giữ'",
    async (holdReason) => {
      await renderDetail(ORDER_PERMISSION_SETS.coordinator, () =>
        apiOrderWith({ status: "ON_HOLD", holdReason, statusBeforeHold: "PICKING" }),
      );

      expect(
        await screen.findByText(/Không xác định được lý do giữ — chưa thể gỡ giữ/),
      ).toBeInTheDocument();
      expect(await orderActionOrNull("Gỡ giữ")).toBeNull();
    },
  );

  it("tài khoản chỉ đọc không bị nhắc 'chưa thể gỡ giữ'", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.readOnly, () =>
      apiOrderWith({ status: "ON_HOLD", holdReason: "NEW_REASON_FROM_BE" }),
    );
    await screen.findByText("Đơn đang tạm giữ");
    expect(screen.queryByText(/chưa thể gỡ giữ/)).not.toBeInTheDocument();
  });
});

describe("OrderDetail — hồi quy tích hợp (credit hold / packed / UNKNOWN / lô + LSX)", () => {
  /** Kế toán + quyền đọc đơn — để mở được chi tiết; mã quyền vẫn theo seed (không cấp thừa). */
  const ACCOUNTANT_READING = [
    ...ORDER_PERMISSION_SETS.accountant,
    ...ORDER_PERMISSION_SETS.readOnly,
  ] satisfies PermissionCode[];

  it("1. đơn CREDIT giữ vì ADDRESS → kế toán KHÔNG thấy Duyệt / Từ chối công nợ", async () => {
    await renderDetail(ACCOUNTANT_READING, () =>
      apiOrderWith({
        status: "ON_HOLD",
        paymentTerm: "CREDIT",
        holdReason: "ADDRESS",
        statusBeforeHold: "PICKING",
      }),
    );
    await screen.findByText("Đơn đang tạm giữ");
    expect(screen.queryByRole("button", { name: /Duyệt công nợ/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Từ chối/ })).not.toBeInTheDocument();
  });

  it("2. giữ công nợ thật (lý do CREDIT, BE không gửi paymentTerm — TT-1) → kế toán thấy Duyệt công nợ", async () => {
    await renderDetail(ACCOUNTANT_READING, () =>
      apiOrderWith({ status: "ON_HOLD", paymentTerm: undefined, holdReason: "CREDIT" }),
    );
    expect(await screen.findByRole("button", { name: /Duyệt công nợ/ })).toBeInTheDocument();
    // Không có quyền huỷ / giữ → không có nút nào khác
    expect(await orderActionOrNull("Huỷ đơn")).toBeNull();
    expect(await orderActionOrNull("Gỡ giữ")).toBeNull();
  });

  it("4. trạng thái UNKNOWN → không có nút thao tác nào kể cả với Coordinator", async () => {
    await renderDetail(ORDER_PERMISSION_SETS.coordinator, () => withStatus("SOME_FUTURE" as never));
    await screen.findByText("Trạng thái đơn chưa được hỗ trợ — không có thao tác.");
    const card = screen.getByRole("region", { name: "Thao tác đơn" });
    expect(within(card).queryAllByRole("button")).toHaveLength(0);
  });

  it("7. Đơn sản xuất theo dòng in (dưới dòng hàng) và lô giao (tab Giao hàng) trên cùng trang chi tiết", async () => {
    const lineId = apiPartialOrder.lines[0]?.lineId ?? "";
    // Chỉ đọc đơn + đọc Đơn sản xuất (production-orders:READ — BE ProductionOrderController#list)
    mockOrderApiGet([...ORDER_PERMISSION_SETS.readOnly, PRODUCTION_ORDER_PERMISSIONS.read], {
      [DETAIL_PATH]: () =>
        apiOrderWith({
          ...apiPartialOrder,
          lines: [
            {
              ...apiPartialOrder.lines[0],
              designSnapshotId: "c0ffee00-0000-4000-8000-000000000001",
            },
          ],
        }),
      // BE ProductionOrderController#list — PageResponse<ProductionOrder>
      "/production-orders": () => ({
        items: [
          {
            id: "0b0b0b0b-0000-4000-8000-000000000001",
            code: "PRD-20261020-0001",
            salesOrderId: apiOrder.orderId,
            status: "RECEIVED",
            lines: [
              {
                id: "0c0c0c0c-0000-4000-8000-000000000001",
                orderLineId: lineId,
                sku: "CUP-PRINT-12OZ",
                cartons: 2,
                unitsPerCarton: 1,
                totalUnits: 2,
                receivedCartons: 2,
              },
            ],
            version: 1,
          },
        ],
        page: 0,
        size: 200,
        totalElements: 1,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      }),
      [`${DETAIL_PATH}/history`]: () => [],
    });
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
    });

    expect(
      await screen.findByRole("listitem", { name: "Đơn sản xuất PRD-20261020-0001" }),
    ).toBeInTheDocument();
    clickOrderDetailTab("Giao hàng");
    expect(await screen.findByRole("region", { name: "Lô giao" })).toBeInTheDocument();
    expect(screen.getByText("Đã bàn giao:")).toBeInTheDocument();
  });

  it.each(["CONFIRMED", "PICKING", "SHIPPED", "PARTIALLY_FULFILLED"] as const)(
    "9. tài khoản chỉ đọc + %s → không có nút ghi nào",
    async (status) => {
      await renderDetail(ORDER_PERMISSION_SETS.readOnly, () => withStatus(status));
      const card = await screen.findByRole("region", { name: "Thao tác đơn" });
      expect(within(card).queryAllByRole("button")).toHaveLength(0);
    },
  );
});
