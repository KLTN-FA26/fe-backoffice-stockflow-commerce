/**
 * Hàng đợi yêu cầu huỷ (`/admin/orders/cancellation-requests`, docs 17 §4.8 bước 28): gate bằng
 * `sales-order-cancellations:READ`, chỉ lấy yêu cầu đang chờ, nút quyết định theo `…:UPDATE`, trạng thái rỗng / lỗi.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QUOTE_PERMISSIONS } from "@/constants";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { CancellationRequestList } from "./CancellationRequestList";

import {
  REQUEST_ID,
  REQUESTS_PATH,
  WF4_PERMISSION_SETS,
  apiCancellationRequest,
  callsTo,
  requestPage,
} from "../../__fixtures__/wf4";
import { DETAIL_PATH } from "../../__fixtures__/detail";
import { apiOrder } from "../../__fixtures__/order";
import { mockOrderApiGet, renderOrderScreen } from "../../__fixtures__/render";

import type { PermissionCode } from "@/lib/auth";
import type { RouteHandler } from "../../__fixtures__/render";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

async function renderQueue(
  permissions: readonly PermissionCode[],
  list: RouteHandler = () => requestPage([apiCancellationRequest()]),
  searchParams = "",
) {
  const spy = mockOrderApiGet(permissions, {
    [REQUESTS_PATH]: list,
    [DETAIL_PATH]: () => apiOrder,
  });
  await act(async () => {
    renderOrderScreen(<CancellationRequestList />, searchParams);
  });
  return spy;
}

describe("Hàng đợi yêu cầu huỷ — gate theo mã quyền BE", () => {
  it("Sale (…:READ + …:UPDATE): thấy hàng, mã đơn link tới thẻ yêu cầu huỷ của đơn, nút Duyệt huỷ + Từ chối", async () => {
    await renderQueue(WF4_PERMISSION_SETS.sales);
    const link = await screen.findByRole("link", { name: apiOrder.orderNumber });
    expect(link).toHaveAttribute("href", `/admin/orders/${apiOrder.orderId}#cancellation-request`);
    expect(screen.getByText("Khách yêu cầu")).toBeInTheDocument();
    expect(screen.getByText("Khách hoãn dự án")).toBeInTheDocument();
    // Mở ở Tất cả (owner WF04): hàng có thể ở mọi trạng thái nên có cột "Trạng thái"
    expect(screen.getByRole("columnheader", { name: "Trạng thái" })).toBeInTheDocument();
    // BO-UX-36: menu "⋯" của dòng mang số đơn; "Duyệt huỷ" tông nguy hiểm
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: `Thao tác với ${apiOrder.orderNumber}` }));
    const menu = await screen.findByRole("dialog");
    const approve = within(menu).getByRole("button", { name: "Duyệt huỷ" });
    expect(within(approve).getByText("Duyệt huỷ")).toHaveClass("text-danger");
    expect(within(menu).getByRole("button", { name: "Từ chối" })).toBeInTheDocument();
  });

  it("BO-UX-34: khách, tổng đơn, đã thu, trạng thái đơn đọc từ đơn khi BE chưa gửi R5-6; R5-6 có thì dùng luôn", async () => {
    const spy = await renderQueue(WF4_PERMISSION_SETS.sales, () =>
      requestPage([
        apiCancellationRequest({
          requestId: "r-r5",
          orderNumber: "SO-R5-0001",
          customerName: "Công ty In Ấn Sao Mai",
          orderTotal: 28_620_000,
          paidTotal: 8_586_000,
          orderStatus: "IN_PRODUCTION",
          printingStarted: true,
          note: "a".repeat(200),
        }),
      ]),
    );
    const row = (await screen.findByRole("link", { name: "SO-R5-0001" })).closest(
      "tr",
    ) as HTMLElement;
    expect(within(row).getByText("Công ty In Ấn Sao Mai")).toBeInTheDocument();
    expect(within(row).getByText(/28\.620\.000/)).toBeInTheDocument();
    // What was paid stands under the total, the printing under the order's status
    expect(within(row).getByText(/^Đã thu 8\.586\.000/)).toBeInTheDocument();
    expect(within(row).getByText("Đã in hàng loạt")).toBeInTheDocument();
    // Đủ R5-6 → không gọi chi tiết đơn
    expect(callsTo(spy, DETAIL_PATH)).toBe(0);
    // Ghi chú dài: nút "Xem thêm" mở hết (aria-expanded)
    const more = within(row).getByRole("button", { name: "Xem thêm" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    await userEvent.setup().click(more);
    expect(within(row).getByRole("button", { name: "Thu gọn" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("mở ở Tất cả: không gửi status, trang 0", async () => {
    const spy = await renderQueue(WF4_PERMISSION_SETS.sales);
    await screen.findByRole("link", { name: apiOrder.orderNumber });
    const params = (
      spy.mock.calls.find((c) => c[0] === REQUESTS_PATH)?.[1] as { params: URLSearchParams }
    ).params;
    expect(params.has("status")).toBe(false);
    expect(params.get("page")).toBe("0");
  });

  it("chọn Đang chờ trên URL → status=PENDING, không có cột Trạng thái (cả hàng cùng một trạng thái)", async () => {
    const spy = await renderQueue(WF4_PERMISSION_SETS.sales, undefined, "?status=PENDING");
    await screen.findByRole("link", { name: apiOrder.orderNumber });
    const params = (
      spy.mock.calls.find((c) => c[0] === REQUESTS_PATH)?.[1] as { params: URLSearchParams }
    ).params;
    expect(params.get("status")).toBe("PENDING");
    expect(screen.queryByRole("columnheader", { name: "Trạng thái" })).not.toBeInTheDocument();
  });

  it("chỉ đọc (không …:UPDATE) → thấy hàng nhưng không có nút quyết định", async () => {
    await renderQueue(WF4_PERMISSION_SETS.salesReadOnly);
    const row = (await screen.findByRole("link", { name: apiOrder.orderNumber })).closest("tr")!;
    // Trong HÀNG: nút chọn nhanh trạng thái "Từ chối" của thanh công cụ không phải nút quyết định
    expect(within(row).queryByRole("button", { name: /^Thao tác với/ })).not.toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: /^Duyệt huỷ/ })).not.toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: /^Từ chối/ })).not.toBeInTheDocument();
  });

  it("Kế toán / quản lý kho (không …:READ) → chặn trang, KHÔNG gọi API hàng đợi", async () => {
    for (const permissions of [
      WF4_PERMISSION_SETS.accountant,
      WF4_PERMISSION_SETS.warehouseManager,
    ]) {
      const spy = await renderQueue(permissions);
      expect(await screen.findByText("Bạn không có quyền")).toBeInTheDocument();
      expect(callsTo(spy, REQUESTS_PATH)).toBe(0);
      vi.restoreAllMocks();
      document.body.innerHTML = "";
    }
  });

  it("không có quyền đọc đơn (sales-orders:READ) → mã đơn không là link, không gọi chi tiết đơn", async () => {
    const withoutOrderRead = WF4_PERMISSION_SETS.sales.filter(
      (code) => code !== "sales-orders:READ",
    );
    const spy = await renderQueue(withoutOrderRead);
    // BO-UX-6: không hiện mảnh UUID làm "mã đơn" — nhãn trung tính
    const table = await screen.findByRole("table");
    expect(table.textContent).not.toContain(apiOrder.orderId.slice(0, 8));
    expect(within(table).getAllByText("Đơn hàng").length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: /SO-/ })).not.toBeInTheDocument();
    expect(callsTo(spy, DETAIL_PATH)).toBe(0);
  });

  it("hàng đã quyết (Approved / Rejected / Expired) lọt vào danh sách → không có nút mutating", async () => {
    await renderQueue(WF4_PERMISSION_SETS.sales, () =>
      requestPage([
        apiCancellationRequest({ requestId: "r-1", status: "APPROVED" }),
        apiCancellationRequest({ requestId: "r-2", status: "REJECTED" }),
        apiCancellationRequest({ requestId: "r-3", status: "EXPIRED" }),
      ]),
    );
    await screen.findAllByRole("link", { name: apiOrder.orderNumber });
    expect(screen.queryByRole("button", { name: /^Thao tác với/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Duyệt huỷ/ })).not.toBeInTheDocument();
  });
});

describe("Hàng đợi yêu cầu huỷ — trạng thái rỗng / lỗi", () => {
  it("chưa có yêu cầu nào → EmptyState có hướng dẫn", async () => {
    await renderQueue(WF4_PERMISSION_SETS.sales, () => requestPage([]));
    // Thanh lọc và tên cột vẫn còn, câu báo trống nằm trong bảng — như mọi danh sách khác
    expect(
      await within(await screen.findByRole("table")).findByText("Chưa có yêu cầu huỷ nào"),
    ).toBeInTheDocument();
  });

  it("API lỗi → thông báo lỗi tải + nút Thử lại (không phải trạng thái rỗng)", async () => {
    await renderQueue(WF4_PERMISSION_SETS.sales, () => {
      throw new ApiError(500, "INTERNAL_ERROR", "boom", undefined, "t-1");
    });
    expect(
      await screen.findByRole("button", { name: "Thử lại" }, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Chưa có yêu cầu huỷ nào")).not.toBeInTheDocument();
  });
});

describe("Hàng đợi yêu cầu huỷ — duyệt / từ chối từ hàng", () => {
  it("duyệt từ hàng: mô tả hộp thoại nêu mã đơn đã tải, POST đúng đường dẫn, body {}", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: apiOrder });
    await renderQueue(WF4_PERMISSION_SETS.sales);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: `Thao tác với ${apiOrder.orderNumber}` }),
    );
    await user.click(await screen.findByRole("button", { name: "Duyệt huỷ" }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(dialog).toHaveTextContent(new RegExp(apiOrder.orderNumber)));
    await user.click(within(dialog).getByRole("button", { name: "Duyệt và huỷ đơn" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `/orders/${apiOrder.orderId}/cancellation-requests/${REQUEST_ID}/approval`,
        {},
        expect.anything(),
      ),
    );
  });

  it("BO-UX-35: hộp thoại duyệt từ hàng nhận số đã thu và giai đoạn in của chính hàng đó (không phải nút Từ chối)", async () => {
    await renderQueue(WF4_PERMISSION_SETS.sales, () =>
      requestPage([
        apiCancellationRequest({
          orderNumber: apiOrder.orderNumber,
          paidTotal: 8_586_000,
          printingStarted: false,
        }),
      ]),
    );
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: `Thao tác với ${apiOrder.orderNumber}` }),
    );
    await user.click(await screen.findByRole("button", { name: "Duyệt huỷ" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Khách đã trả")).toBeInTheDocument();
    expect(within(dialog).getByText(/8\.586\.000/)).toBeInTheDocument();
    expect(within(dialog).getByText("Chưa in hàng loạt")).toBeInTheDocument();
    expect(within(dialog).getByRole("radio", { name: "Giữ theo % số tiền đã thu" })).toBeDisabled();
  });
});

describe("Toolbar + lọc header cột (data-table-mode-a §4.1, §4.3)", () => {
  const twoRequests = () =>
    requestPage([
      apiCancellationRequest({
        requestId: "r-a",
        orderNumber: "SO-A-0001",
        customerName: "Công ty Sao Mai",
        reasonCode: "CUSTOMER_REQUEST",
      }),
      apiCancellationRequest({
        requestId: "r-b",
        orderNumber: "SO-B-0002",
        customerName: "Công ty Hoà Bình",
        note: "Đổi nhà cung cấp",
      }),
    ]);

  it("ô tìm chỉ lọc trang đang xem: thu hẹp dòng, KHÔNG gọi lại API", async () => {
    const spy = await renderQueue(WF4_PERMISSION_SETS.sales, twoRequests);
    await screen.findByRole("link", { name: "SO-B-0002" });
    const before = callsTo(spy, REQUESTS_PATH);

    await userEvent
      .setup()
      .type(screen.getByRole("textbox", { name: /Tìm trong trang theo/ }), "sao mai");

    expect(screen.getByRole("link", { name: "SO-A-0001" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "SO-B-0002" })).not.toBeInTheDocument();
    expect(callsTo(spy, REQUESTS_PATH)).toBe(before);
  });

  it("lọc chữ trên header cột Đơn hàng: thu hẹp dòng + chip 'Tìm trong cột', X trả lại dòng", async () => {
    const spy = await renderQueue(WF4_PERMISSION_SETS.sales, twoRequests);
    await screen.findByRole("link", { name: "SO-A-0001" });
    const before = callsTo(spy, REQUESTS_PATH);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Lọc đơn hàng" }));
    await user.type(screen.getByPlaceholderText("Tìm theo đơn hàng…"), "b-0002");

    expect(screen.queryByRole("link", { name: "SO-A-0001" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "SO-B-0002" })).toBeInTheDocument();
    expect(screen.getByText("Đơn hàng “b-0002”")).toBeInTheDocument();
    expect(callsTo(spy, REQUESTS_PATH)).toBe(before);

    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Xoá Tìm trong cột" }));
    expect(await screen.findByRole("link", { name: "SO-A-0001" })).toBeInTheDocument();
  });

  it("lọc không ra: header bảng vẫn còn, 'Bỏ bộ lọc' trả lại dòng", async () => {
    await renderQueue(WF4_PERMISSION_SETS.sales, twoRequests);
    await screen.findByRole("link", { name: "SO-A-0001" });
    const user = userEvent.setup();

    await user.type(screen.getByRole("textbox", { name: /Tìm trong trang theo/ }), "không có");

    expect(screen.getByText("Không tìm thấy kết quả")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Đơn hàng/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bỏ bộ lọc" }));
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "SO-B-0002" })).toBeInTheDocument(),
    );
  });
});

describe("Lọc trạng thái yêu cầu (BE `status`)", () => {
  const statusParam = (spy: Awaited<ReturnType<typeof renderQueue>>) =>
    (spy.mock.calls.findLast((c) => c[0] === REQUESTS_PATH)?.[1] as { params: URLSearchParams })
      .params;

  it("chọn 'Đã duyệt' trên URL → gửi status=APPROVED, hiện cột Trạng thái, dòng đã duyệt không có nút quyết định", async () => {
    const spy = await renderQueue(
      WF4_PERMISSION_SETS.sales,
      () => requestPage([apiCancellationRequest({ status: "APPROVED" })]),
      "?status=APPROVED",
    );
    await screen.findByRole("link", { name: apiOrder.orderNumber });
    expect(statusParam(spy).get("status")).toBe("APPROVED");
    expect(screen.getByRole("columnheader", { name: "Trạng thái" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Thao tác với/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xoá Trạng thái" })).toBeInTheDocument();
  });

  it("'Tất cả' → không gửi status", async () => {
    const spy = await renderQueue(WF4_PERMISSION_SETS.sales, undefined, "?status=ALL");
    await screen.findByRole("link", { name: apiOrder.orderNumber });
    expect(statusParam(spy).has("status")).toBe(false);
  });
});

describe("Hàng đợi yêu cầu huỷ — responsibleToMe, customerId (HOP-DONG-API-1 §C-Q Q-5, §E5)", () => {
  const sentParams = (spy: Awaited<ReturnType<typeof renderQueue>>) =>
    spy.mock.calls
      .filter(([url]) => url === REQUESTS_PATH)
      .map(([, config]) => (config as { params: URLSearchParams }).params);

  it("link của ô 'Yêu cầu huỷ chờ xử lý' (?status=PENDING&responsibleToMe=true) → gửi nguyên hai tham số cho BE", async () => {
    const spy = await renderQueue(
      WF4_PERMISSION_SETS.sales,
      () => requestPage([apiCancellationRequest()]),
      "?status=PENDING&responsibleToMe=true",
    );
    await screen.findByRole("link", { name: apiOrder.orderNumber });
    const params = sentParams(spy).at(-1);
    expect(params?.get("status")).toBe("PENDING");
    expect(params?.get("responsibleToMe")).toBe("true");
    expect(screen.getByRole("switch", { name: "Khách của tôi" })).toBeChecked();
  });

  it("hồ sơ khác Kinh doanh: mặc định không lọc theo khách phụ trách; tick → gọi lại với responsibleToMe=true", async () => {
    const spy = await renderQueue(WF4_PERMISSION_SETS.sales);
    await screen.findByRole("link", { name: apiOrder.orderNumber });
    expect(sentParams(spy).some((params) => params.has("responsibleToMe"))).toBe(false);
    await userEvent.setup().click(screen.getByRole("switch", { name: "Khách của tôi" }));
    await waitFor(() => expect(sentParams(spy).at(-1)?.get("responsibleToMe")).toBe("true"));
  });

  it("?customerId= trên URL (vd mở từ hồ sơ khách) → gửi customerId cho BE, có chip để bỏ", async () => {
    const spy = await renderQueue(
      WF4_PERMISSION_SETS.salesReadOnly,
      () => requestPage([apiCancellationRequest()]),
      "?customerId=cus-1",
    );
    await screen.findByRole("link", { name: apiOrder.orderNumber });
    expect(sentParams(spy).at(-1)?.get("customerId")).toBe("cus-1");
    expect(screen.getAllByText(/Đang lọc một khách/).length).toBeGreaterThan(0);
  });
});

/** Thanh "Cấu hình / Đặt lại" chỉ hiện khi danh sách lệch mặc định (R6 B1) — ẩn hẳn hoặc nút bị khoá đều là "không có". */
function expectNoReset() {
  const reset = screen.queryByRole("button", { name: "Đặt lại" });
  if (reset) expect(reset).toBeDisabled();
}

describe("Hàng đợi yêu cầu huỷ — mở ở Tất cả, cả với hồ sơ Kinh doanh (owner WF04)", () => {
  /** Hồ sơ Kinh doanh = giữ quyền đặc trưng lập báo giá. */
  const SALES_PROFILE: readonly PermissionCode[] = [
    ...WF4_PERMISSION_SETS.sales,
    QUOTE_PERMISSIONS.create,
  ];
  const sentParams = (spy: Awaited<ReturnType<typeof renderQueue>>) =>
    spy.mock.calls
      .filter(([url]) => url === REQUESTS_PATH)
      .map(([, config]) => (config as { params: URLSearchParams }).params);

  it("Sale: mặc định không gửi status cũng không gửi responsibleToMe, ô không tick, không có Đặt lại", async () => {
    const spy = await renderQueue(SALES_PROFILE);
    await screen.findByRole("link", { name: apiOrder.orderNumber });
    expect(sentParams(spy).length).toBeGreaterThan(0);
    for (const params of sentParams(spy)) {
      expect(params.has("status")).toBe(false);
      expect(params.has("responsibleToMe")).toBe(false);
    }
    expect(screen.getByRole("switch", { name: "Khách của tôi" })).not.toBeChecked();
    expectNoReset();
  });

  it("Sale, rỗng ở Tất cả → câu 'Chưa có yêu cầu huỷ nào'", async () => {
    await renderQueue(SALES_PROFILE, () => requestPage([]));
    expect(await screen.findByText("Chưa có yêu cầu huỷ nào")).toBeInTheDocument();
  });

  it("Sale tick 'Khách của tôi' → gọi lại với responsibleToMe=true, lệch mặc định nên hiện Đặt lại", async () => {
    const spy = await renderQueue(SALES_PROFILE);
    await screen.findByRole("link", { name: apiOrder.orderNumber });
    await userEvent.setup().click(screen.getByRole("switch", { name: "Khách của tôi" }));
    await waitFor(() => expect(sentParams(spy).at(-1)?.get("responsibleToMe")).toBe("true"));
    expect(await screen.findByRole("button", { name: "Đặt lại" })).toBeEnabled();
  });

  it("Đặt lại / Bỏ lọc từ một lọc trạng thái → về Tất cả, không gửi status", async () => {
    const spy = await renderQueue(
      SALES_PROFILE,
      () => requestPage([apiCancellationRequest()]),
      "?status=PENDING&responsibleToMe=true",
    );
    await screen.findByRole("link", { name: apiOrder.orderNumber });
    expect(sentParams(spy).at(-1)?.get("status")).toBe("PENDING");
    await userEvent.setup().click(screen.getByRole("button", { name: "Đặt lại" }));
    await waitFor(() => {
      expect(sentParams(spy).at(-1)?.has("status")).toBe(false);
      expect(sentParams(spy).at(-1)?.has("responsibleToMe")).toBe(false);
    });
    expect(screen.getByRole("switch", { name: "Khách của tôi" })).not.toBeChecked();
    expectNoReset();
  });
});
