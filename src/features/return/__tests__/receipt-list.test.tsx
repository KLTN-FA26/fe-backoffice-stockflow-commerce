import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RETURN_RECEIPT_LABELS as L } from "@/constants/labels-return";
import { bePage } from "@/test/api-screen";

import { ReturnReceiptList } from "..";
import { WAREHOUSE_GRANTS, mockReturnApi, renderReturnScreen } from "../__fixtures__/screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const row = (over: Record<string, unknown> = {}) => ({
  id: "gr-1",
  number: "GR-RET-0001",
  receiptType: "RETURN",
  status: "DRAFT",
  warehouseId: "wh-1",
  orderId: "ord-1",
  returnRequestId: "ret-1",
  receivedAt: "2026-11-15T03:00:00Z",
  closedAt: null,
  cartonCount: 2,
  ...over,
});

function renderList(searchParams = "", items: unknown[] = [row()]) {
  const { get } = mockReturnApi(WAREHOUSE_GRANTS, {
    get: { "/goods-receipts/returns": () => bePage(items) },
  });
  renderReturnScreen(<ReturnReceiptList />, searchParams);
  /** Tham số của lần gọi danh sách gần nhất (BE nhận `URLSearchParams`). */
  const lastParams = () =>
    (
      get.mock.calls.filter(([url]) => url === "/goods-receipts/returns").at(-1)?.[1] as {
        params: URLSearchParams;
      }
    ).params;
  return { get, lastParams };
}

describe("Phiếu nhập hàng hoàn — danh sách (backoffice-erp-ui A)", () => {
  it("nút 'Tạo mới' nằm trên thanh breadcrumb, mở hộp lập phiếu", async () => {
    const user = userEvent.setup();
    renderList();
    const create = await screen.findByRole("button", { name: L.createAria });
    expect(document.getElementById("header-actions")).toContainElement(create);
    await user.click(create);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("ô tìm gửi `search` của BE (số phiếu) và có chip 'Tìm kiếm chính'", async () => {
    const user = userEvent.setup();
    const { lastParams } = renderList();
    await screen.findByRole("link", { name: "GR-RET-0001" });
    await user.type(screen.getByPlaceholderText(L.searchPlaceholder), "0001");
    await waitFor(() => expect(lastParams().get("search")).toBe("0001"));
    expect(screen.getByRole("button", { name: "Xoá Tìm kiếm chính" })).toBeInTheDocument();
  });

  it("mở ở tab 'Tất cả' (WF05): không gửi `status`, có lọc trạng thái trên header", async () => {
    const { lastParams } = renderList();
    await screen.findByRole("link", { name: "GR-RET-0001" });
    expect(lastParams().getAll("status")).toEqual([]);
    expect(screen.getByRole("tab", { name: "Tất cả" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: "Lọc trạng thái" })).toBeInTheDocument();
  });

  it("tab 'Đang nhận' (?tab=draft) chỉ lấy Nháp và không có lọc trạng thái trên header", async () => {
    const { lastParams } = renderList("?tab=draft");
    await screen.findByRole("link", { name: "GR-RET-0001" });
    expect(lastParams().getAll("status")).toEqual(["DRAFT"]);
    expect(screen.queryByRole("button", { name: "Lọc trạng thái" })).toBeNull();
  });

  it("tab 'Tất cả': lọc trạng thái trên header gửi đúng `status` BE", async () => {
    const user = userEvent.setup();
    const { lastParams } = renderList();
    await screen.findByRole("link", { name: "GR-RET-0001" });
    expect(lastParams().getAll("status")).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Lọc trạng thái" }));
    await user.click(await screen.findByRole("option", { name: "Đã đóng" }));
    await waitFor(() => expect(lastParams().getAll("status")).toEqual(["CLOSED"]));
  });

  it("lọc từ link không khớp → header vẫn hiện, 'Bỏ bộ lọc' trả lại dòng", async () => {
    const user = userEvent.setup();
    const { get } = mockReturnApi(WAREHOUSE_GRANTS, {
      get: {
        "/goods-receipts/returns": (params) =>
          (params as URLSearchParams).getAll("status").includes("CANCELLED")
            ? bePage([])
            : bePage([row()]),
      },
    });
    renderReturnScreen(<ReturnReceiptList />, "?status=CANCELLED");
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Số phiếu/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bỏ bộ lọc" }));
    expect(await screen.findByRole("link", { name: "GR-RET-0001" })).toBeInTheDocument();
    expect(get).toHaveBeenCalled();
  });

  it("cột 'Thao tác' gom vào một nút '⋯': xem chi tiết, yêu cầu trả hàng, đơn hàng", async () => {
    const user = userEvent.setup();
    renderList();
    await user.click(await screen.findByRole("button", { name: L.rowActions.menu("GR-RET-0001") }));
    expect(await screen.findByRole("link", { name: L.rowActions.detail })).toHaveAttribute(
      "href",
      "/admin/receipts/returns/gr-1",
    );
    expect(screen.getByRole("link", { name: L.rowActions.rma })).toBeInTheDocument();
    // The order column's own link says the same thing: one in the row, one in the menu
    expect(screen.getAllByRole("link", { name: L.rowActions.order })).toHaveLength(2);
  });

  it("tắt một cột → header biến mất, chip 'Cột hiển thị', X trả lại", async () => {
    const user = userEvent.setup();
    renderList();
    await screen.findByRole("link", { name: "GR-RET-0001" });
    await user.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
    await user.click(await screen.findByRole("option", { name: L.columns.cartons }));
    await waitFor(() =>
      expect(screen.queryByRole("columnheader", { name: L.columns.cartons })).toBeNull(),
    );
    await user.click(screen.getByRole("button", { name: "Xoá Cột hiển thị" }));
    expect(
      await screen.findByRole("columnheader", { name: L.columns.cartons }),
    ).toBeInTheDocument();
  });
});
