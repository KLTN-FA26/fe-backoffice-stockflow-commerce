import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CREDIT_HOLD_PERMISSIONS,
  ORDER_PERMISSIONS,
  QUOTE_PERMISSIONS,
  UI_LABELS,
} from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_RECEIPT_PERMISSIONS } from "@/constants/payment";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format";
import { HEADER_ACTIONS_ID } from "@/components/shared/HeaderActions";

import { apiOrder, apiOrderPage } from "../__fixtures__/order";
import { ORDER_PERMISSION_SETS, mockOrderApiGet, renderOrderScreen } from "../__fixtures__/render";
import { OrderList } from "./OrderList";

import type { PermissionCode } from "@/lib/auth";
import type { RouteHandler } from "../__fixtures__/render";
import type { OrderDto } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const secondOrder = {
  ...apiOrder,
  orderId: "1c7a8d2f-5d6e-4a2b-8b88-3f4e7a2e3b21",
  orderNumber: "SO-20260908-000432",
  status: "SHIPPED" as const,
};

function renderList(handler: RouteHandler, searchParams = "") {
  mockOrderApiGet(ORDER_PERMISSION_SETS.salesStaff, { "/orders": handler });
  return renderOrderScreen(<OrderList />, searchParams);
}

/** Query string của lần gọi GET /orders gần nhất. */
function lastListQuery(): URLSearchParams {
  const calls = vi.mocked(api.get).mock.calls.filter(([url]) => url === "/orders");
  const config = calls.at(-1)?.[1] as { params?: unknown } | undefined;
  return new URLSearchParams(String(config?.params ?? ""));
}

afterEach(() => vi.restoreAllMocks());

describe("OrderList — bố cục trang danh sách (BO-UX-2)", () => {
  it("không tiêu đề / phụ đề hiển thị; h1 sr-only; link hàng đợi công nợ trên thanh breadcrumb, không ở hàng tìm", async () => {
    mockOrderApiGet([...ORDER_PERMISSION_SETS.salesStaff, "sales-order-credit-holds:VIEW_PAGE"], {
      "/orders": () => apiOrderPage([apiOrder]),
    });
    renderOrderScreen(<OrderList />);
    await screen.findByText(apiOrder.orderNumber);
    expect(screen.getByRole("heading", { level: 1, name: "Đơn hàng" })).toHaveClass("sr-only");
    expect(screen.queryByText(/Theo dõi đơn bán/)).not.toBeInTheDocument();
    const link = screen.getByRole("link", { name: UI_LABELS.order.creditHoldsTitle });
    expect(link).toHaveAttribute("href", "/admin/orders/credit-holds");
    // backoffice-erp-ui A1/A2: nút của trang ở `#header-actions` (topbar), hàng tìm chỉ còn ô tìm
    const slot = document.getElementById(HEADER_ACTIONS_ID);
    if (!slot) throw new Error("thiếu #header-actions");
    expect(within(slot).getByRole("link", { name: UI_LABELS.order.creditHoldsTitle })).toBe(link);
  });

  it("thanh cấu hình chỉ có chip đang bật — không còn 'Chưa dùng / Tất cả / Tìm theo' (data-table-mode-a §3)", async () => {
    mockOrderApiGet(ORDER_PERMISSION_SETS.salesStaff, {
      "/orders": () => apiOrderPage([apiOrder]),
    });
    renderOrderScreen(<OrderList />);
    await screen.findByText(apiOrder.orderNumber);
    expect(screen.queryByText("Chưa dùng")).toBeNull();
    expect(screen.queryByText("Tìm theo")).toBeNull();
    expect(screen.queryByText("Tìm kiếm chính")).toBeNull();
  });
});

describe("OrderList — công tắc 'Khách của tôi' và link hàng đợi công nợ theo hồ sơ công việc", () => {
  const SALES: PermissionCode[] = [
    ...ORDER_PERMISSION_SETS.salesStaff,
    QUOTE_PERMISSIONS.create,
    CREDIT_HOLD_PERMISSIONS.viewPage,
  ];
  const openAs = async (permissions: PermissionCode[], searchParams = "") => {
    mockOrderApiGet(permissions, { "/orders": () => apiOrderPage([apiOrder]) });
    renderOrderScreen(<OrderList />, searchParams);
    await screen.findByText(apiOrder.orderNumber);
  };

  it("Sale bật công tắc → gửi responsibleToMe=true; tắt → bỏ", async () => {
    await openAs(SALES);
    const user = userEvent.setup();
    const mine = await screen.findByRole("switch", { name: "Khách của tôi" });
    expect(mine).not.toBeChecked();
    expect(lastListQuery().get("responsibleToMe")).toBeNull();
    await user.click(mine);
    await waitFor(() => expect(lastListQuery().get("responsibleToMe")).toBe("true"));
    expect(screen.getByRole("switch", { name: "Khách của tôi" })).toBeChecked();
    expect(screen.getByRole("button", { name: "Xoá Khách của tôi" })).toBeInTheDocument();
    await user.click(screen.getByRole("switch", { name: "Khách của tôi" }));
    expect(screen.getByRole("switch", { name: "Khách của tôi" })).not.toBeChecked();
    expect(screen.queryByRole("button", { name: "Xoá Khách của tôi" })).toBeNull();
  });

  it("menu của Sale đã có hàng đợi công nợ: danh sách không lặp lại link đó", async () => {
    await openAs(SALES);
    await screen.findByRole("switch", { name: "Khách của tôi" });
    expect(screen.queryByRole("link", { name: UI_LABELS.order.creditHoldsTitle })).toBeNull();
  });

  it("Kế toán không phụ trách khách nào: không có công tắc", async () => {
    await openAs([
      ORDER_PERMISSIONS.viewPage,
      ORDER_PERMISSIONS.read,
      PAYMENT_RECEIPT_PERMISSIONS.create,
    ]);
    expect(screen.queryByRole("switch", { name: "Khách của tôi" })).toBeNull();
  });
});

describe("OrderList — phân trang/lọc phía server", () => {
  it("mặc định gửi page=0&size=15, render đơn với nhãn trạng thái tiếng Việt", async () => {
    renderList(() => apiOrderPage([apiOrder, secondOrder]));

    expect(await screen.findByText(apiOrder.orderNumber)).toBeInTheDocument();
    expect(screen.getByText(secondOrder.orderNumber)).toBeInTheDocument();
    expect(String(lastListQuery())).toBe("page=0&size=15");
    // Footer phân trang server: "Hiển thị x–y / tổng" lấy totalElements từ BE
    expect(screen.getByText("Hiển thị 1–2 / 2")).toBeInTheDocument();
    expect(screen.queryByText("PENDING_PAYMENT")).not.toBeInTheDocument();
    // Ngày cùng định dạng với trang chi tiết (formatDate, Asia/Ho_Chi_Minh), không "7/9/2026"
    expect(screen.getAllByText(formatDate(apiOrder.placedAt)).length).toBeGreaterThan(0);
  });

  it("URL ?status=Confirmed&q=SO-2026&page=2 → gửi status=CONFIRMED, search, page=1 (BE đánh số từ 0)", async () => {
    renderList(() => apiOrderPage([]), "?status=Confirmed&q=SO-2026&page=2");

    await waitFor(() => expect(lastListQuery().get("status")).toBe("CONFIRMED"));
    const query = lastListQuery();
    expect(query.get("search")).toBe("SO-2026");
    expect(query.get("page")).toBe("1");
  });
});

describe("OrderList — cột Khách hàng hiện tên, không hiện UUID (QA A5, BE-15)", () => {
  it("BE trả customerName → hiện tên khách; không còn id khách trần trong bảng", async () => {
    renderList(() =>
      apiOrderPage([
        { ...apiOrder, customerName: "Công ty Bao Bì An Phát", customerCode: "0312345678" },
      ]),
    );

    const cell = await screen.findByText("Công ty Bao Bì An Phát");
    expect(cell).toHaveAttribute("title", expect.stringContaining("0312345678"));
    expect(screen.queryByText(apiOrder.customerId as string)).not.toBeInTheDocument();
  });

  it("BE không trả tên / mã → nhãn trung tính, không mảnh UUID (BO-UX-6)", async () => {
    renderList(() => apiOrderPage([apiOrder]));

    await screen.findByText(apiOrder.orderNumber);
    expect(document.body.textContent).not.toContain(
      `KH ${(apiOrder.customerId as string).slice(0, 8)}`,
    );
    expect(screen.queryByText(apiOrder.customerId as string)).not.toBeInTheDocument();
  });
});

describe("OrderList — cột Thanh toán (audit bo-17, BE PR #497)", () => {
  const WITH_INSTALLMENTS = [
    ...ORDER_PERMISSION_SETS.salesStaff,
    PAYMENT_INSTALLMENT_PERMISSIONS.read,
  ];

  /** Ô có đúng nội dung `text` (khoảng trắng của formatMoney chuẩn hoá). */
  const byText = (text: string) =>
    screen.getByText(
      (_, el) =>
        el?.tagName === "SPAN" &&
        (el.textContent ?? "").replace(/\s+/g, " ") === text.replace(/\s+/g, " "),
    );

  function renderWith(permissions: readonly PermissionCode[], rows: OrderDto[]) {
    mockOrderApiGet([...permissions], { "/orders": () => apiOrderPage(rows) });
    return renderOrderScreen(<OrderList />);
  }

  it("đã thu / còn phải thu, phần quá hạn tô đỏ; đơn chưa có đợt → “Chưa có hợp đồng”", async () => {
    renderWith(WITH_INSTALLMENTS, [
      { ...apiOrder, paidAmount: 100000, outstandingAmount: 250000, overdueAmount: 50000 },
      { ...secondOrder, paidAmount: null, outstandingAmount: null, overdueAmount: null },
    ]);

    await screen.findByText(apiOrder.orderNumber);
    expect(screen.getByRole("columnheader", { name: /Thanh toán/ })).toBeInTheDocument();
    expect(byText(`Còn ${formatMoney(250000, "VND")}`)).toBeInTheDocument();
    expect(byText(`Quá hạn ${formatMoney(50000, "VND")}`)).toHaveClass("text-danger");
    expect(screen.getByText("Chưa có hợp đồng")).toBeInTheDocument();
  });

  it("không quá hạn → không có dòng đỏ", async () => {
    renderWith(WITH_INSTALLMENTS, [
      { ...apiOrder, paidAmount: 100000, outstandingAmount: 250000, overdueAmount: 0 },
    ]);

    await screen.findByText(apiOrder.orderNumber);
    expect(screen.queryByText(/Quá hạn/)).not.toBeInTheDocument();
  });

  it("không có payment-installments:READ → không có cột (BE cũng không trả số)", async () => {
    renderWith(ORDER_PERMISSION_SETS.salesStaff, [
      { ...apiOrder, paidAmount: null, outstandingAmount: null, overdueAmount: null },
    ]);

    await screen.findByText(apiOrder.orderNumber);
    expect(screen.queryByRole("columnheader", { name: /Thanh toán/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Chưa có hợp đồng")).not.toBeInTheDocument();
  });

  it("BE chưa trả field (trước PR #497) → không có cột, trang vẫn chạy", async () => {
    renderWith(WITH_INSTALLMENTS, [apiOrder]);

    await screen.findByText(apiOrder.orderNumber);
    expect(screen.queryByRole("columnheader", { name: /Thanh toán/ })).not.toBeInTheDocument();
  });
});

describe("OrderList — liên kết từ tile 'Đơn chờ xử lý' của dashboard", () => {
  it("?status=Pending Payment,Confirmed,In Production,Ready to Fulfill,On Hold → gửi đúng 5 mã BE", async () => {
    renderList(
      () => apiOrderPage([]),
      "?status=Pending%20Payment,Confirmed,In%20Production,Ready%20to%20Fulfill,On%20Hold",
    );

    await waitFor(() => expect(lastListQuery().getAll("status")).toHaveLength(5));
    expect(lastListQuery().getAll("status")).toEqual([
      "PENDING_PAYMENT",
      "CONFIRMED",
      "IN_PRODUCTION",
      "READY_TO_FULFILL",
      "ON_HOLD",
    ]);
  });

  it("URL cũ ?status=Paid / In Fulfilment bị bỏ — không gửi lọc nào", async () => {
    renderList(() => apiOrderPage([]), "?status=Paid,In%20Fulfilment");

    await waitFor(() => expect(String(lastListQuery())).toBe("page=0&size=15"));
  });
});

describe("OrderList — 4 trạng thái màn hình (api-conventions §8)", () => {
  it("đang tải → giữ header thật, skeleton bảng hiện bên dưới", async () => {
    // Dựng mock TRƯỚC khi render: /identity/me trả quyền, /orders treo (không bao giờ trả) để
    // giữ trạng thái đang tải — không phụ thuộc thứ tự request.
    vi.spyOn(api, "get").mockImplementation((url: string) => {
      if (url === "/identity/me/permissions") {
        return Promise.resolve({
          data: {
            roles: ["TEST"],
            permissions: ORDER_PERMISSION_SETS.salesStaff,
            dataScope: "ALL",
          },
        });
      }
      return new Promise(() => {});
    });
    renderOrderScreen(<OrderList />);

    // Quyền tải xong → header thật hiện; /orders còn treo → skeleton bảng bên dưới
    expect(await screen.findByRole("heading", { name: "Đơn hàng" })).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Đang tải nội dung" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading")).toHaveLength(1);
  });

  it("chưa có đơn nào → 'Chưa có đơn hàng'", async () => {
    renderList(() => apiOrderPage([]));
    expect(await screen.findByText("Chưa có đơn hàng")).toBeInTheDocument();
  });

  it("lọc không ra kết quả → 'Không tìm thấy kết quả' + Bỏ bộ lọc (khác màn chưa có đơn)", async () => {
    renderList(() => apiOrderPage([]), "?q=khong-co");

    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bỏ bộ lọc" })).toBeInTheDocument();
    expect(screen.queryByText("Chưa có đơn hàng")).not.toBeInTheDocument();
  });

  it("lỗi 5xx → không nuốt thành danh sách trống, có Thử lại gọi lại API", async () => {
    renderList(() => {
      throw new ApiError(500, "INTERNAL_ERROR", "boom", undefined, "corr-9");
    });

    expect(await screen.findByText(UI_LABELS.loadError.serverTitle)).toBeInTheDocument();
    // Lỗi server hiện câu tiếng Việt chung, không hiện message BE ("boom")
    expect(screen.getByText(UI_LABELS.loadError.serverDescription)).toBeInTheDocument();
    expect(screen.queryByText("boom")).not.toBeInTheDocument();
    expect(screen.getByText("corr-9")).toBeInTheDocument();
    expect(screen.queryByText("Chưa có đơn hàng")).not.toBeInTheDocument();

    // 5xx là lỗi tạm thời: hook tự retry 2 lần (tổng 3 lần gọi) trước khi hiện màn lỗi
    const listCalls = () => vi.mocked(api.get).mock.calls.filter(([url]) => url === "/orders");
    expect(listCalls()).toHaveLength(3);

    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(listCalls().length).toBeGreaterThan(3));
  });

  it("403 → 'Bạn không có quyền', không có nút Thử lại", async () => {
    renderList(() => {
      throw new ApiError(403, "FORBIDDEN", "Not authorised");
    });

    expect(await screen.findByText("Bạn không có quyền")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Thử lại" })).not.toBeInTheDocument();
  });

  it("response sai hợp đồng (parse fail) → 'Dữ liệu trả về không đúng định dạng'", async () => {
    renderList(() => ({ items: [{ orderId: "x" }] }));
    expect(await screen.findByText("Dữ liệu trả về không đúng định dạng")).toBeInTheDocument();
  });
});

describe("OrderList — kiểm quyền trước khi gọi API", () => {
  function renderWith(permissions: readonly PermissionCode[]) {
    mockOrderApiGet(permissions, { "/orders": () => apiOrderPage([apiOrder]) });
    return renderOrderScreen(<OrderList />);
  }

  it("WAREHOUSE_STAFF (không có sales-orders) → 'Bạn không có quyền', không gọi GET /orders", async () => {
    renderWith(ORDER_PERMISSION_SETS.none);

    // Màn chặn cả trang có tiêu đề trang (h1) + đường về, cùng kiểu màn lỗi chi tiết
    expect(
      await screen.findByRole("heading", { name: UI_LABELS.loadError.forbiddenTitle }),
    ).toBeInTheDocument();
    // Cùng bố cục màn lỗi NCC: PageHeader (h1) là tên trang
    expect(
      screen.getByRole("heading", { level: 1, name: UI_LABELS.order.pageTitle }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Về trang tổng quan" })).toBeInTheDocument();
    expect(vi.mocked(api.get).mock.calls.some(([url]) => url === "/orders")).toBe(false);
  });

  it("chỉ VIEW_PAGE (thiếu READ) → mở được trang nhưng không gọi GET /orders, không hiện toolbar", async () => {
    renderWith(ORDER_PERMISSION_SETS.viewOnly);

    expect(await screen.findByText(UI_LABELS.order.noReadDescription)).toBeInTheDocument();
    expect(vi.mocked(api.get).mock.calls.some(([url]) => url === "/orders")).toBe(false);
    expect(screen.queryByPlaceholderText(/Tìm theo mã đơn/)).not.toBeInTheDocument();
  });
});
