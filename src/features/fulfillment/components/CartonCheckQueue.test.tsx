import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { PAGE_SIZE, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { OTHER_STARTER_ID, QUEUE_PATH, STARTER_ID, queueRow } from "../__fixtures__/carton-check";
import {
  IDENTITIES,
  mockFulfillmentApi,
  patchCmdk,
  renderFulfillmentScreen,
} from "../__fixtures__/render";
import { PICKER_ID, WAREHOUSE_ID, bePage } from "../__fixtures__/task";
import { CartonCheckQueue } from "./CartonCheckQueue";

import type { TestIdentity } from "../__fixtures__/render";
import type { CartonCheckQueueRowDto } from "../carton-check-types";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

beforeAll(patchCmdk);

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  push.mockClear();
});

const L = UI_LABELS.cartonCheck;
const FILTER_TOOL = "Bộ lọc";

/** Chọn một trạng thái trong cột "Trạng thái" của bảng "Bộ lọc" (backoffice-erp-ui A3–A4); đóng bảng sau khi chọn. */
async function pickStatus(user: ReturnType<typeof userEvent.setup>, label: string) {
  await user.click(screen.getByRole("button", { name: FILTER_TOOL }));
  const column = await screen.findByRole("region", { name: L.filters.status });
  await user.click(within(column).getByRole("option", { name: label }));
  await user.keyboard("{Escape}");
}
const WAREHOUSES = bePage([
  { id: "wh-1", prefix: "HN01", name: "Kho Hà Nội", status: "ACTIVE" },
  { id: "wh-2", prefix: "HCM01", name: "Kho TP.HCM", status: "ACTIVE" },
]);

function renderQueue(
  rows: CartonCheckQueueRowDto[] | ((params: unknown) => unknown),
  identity: TestIdentity = IDENTITIES.warehouseStaff,
  search = "",
) {
  const spies = mockFulfillmentApi(identity, {
    [QUEUE_PATH]: typeof rows === "function" ? rows : () => bePage(rows),
    "/warehouses": () => WAREHOUSES,
  });
  const urls: string[] = [];
  renderFulfillmentScreen(<CartonCheckQueue />, undefined, search, ({ queryString }) => {
    urls.push(queryString);
  });
  return { ...spies, urls };
}

const queueCalls = (get: ReturnType<typeof renderQueue>["get"]) =>
  get.mock.calls
    .filter(([url]) => url === QUEUE_PATH)
    .map(([, config]) => (config as { params: unknown }).params);

const searchOf = (params: unknown) => (params as { search?: string } | undefined)?.search;

describe("CartonCheckQueue — hàng chờ kiểm thùng", () => {
  it("hiện đơn chờ của kho của tab: số đơn, người lấy, người kiểm, trạng thái, tiến độ thùng, số shipment", async () => {
    const { get } = renderQueue([
      queueRow(),
      queueRow({
        taskId: "t2",
        orderNumber: "SO-20261010-000432",
        warehouseId: "wh-2",
        status: "IN_PROGRESS",
        startedBy: OTHER_STARTER_ID,
        startedByName: "Nguyễn Văn Đạt",
        cartonCount: 4,
        checkedCount: 3,
        labeledCount: 2,
        shipmentCount: 1,
      }),
    ]);

    const first = (await screen.findByText("SO-20261010-000431")).closest("tr") as HTMLElement;
    expect(within(first).getByText(L.noStarter)).toBeInTheDocument();
    expect(within(first).getByText("Chờ xử lý")).toBeInTheDocument();
    const second = screen.getByText("SO-20261010-000432").closest("tr") as HTMLElement;
    expect(within(second).getByText("Nguyễn Văn Đạt")).toBeInTheDocument();
    expect(within(second).getByText("Đang xử lý")).toBeInTheDocument();
    expect(within(second).getByText(L.cartonsCell(2, 4))).toBeInTheDocument();
    // Mọi dòng cùng kho của tab → không còn cột Kho
    expect(screen.queryByRole("columnheader", { name: L.queueColumns.warehouse })).toBeNull();
    // Phân trang BE: trang 0, mặc định PAGE_SIZE.md; luôn gửi kho của tab; mở ở Tất cả (status=ALL, kể cả phiên đã xong)
    expect(queueCalls(get)[0]).toEqual({
      page: 0,
      size: PAGE_SIZE.md,
      warehouseId: WAREHOUSE_ID,
      status: "ALL",
    });
  });

  it("người đang kiểm là chính mình → hiện tên tài khoản, không hiện 'Bạn'", async () => {
    renderQueue([
      queueRow({ status: "IN_PROGRESS", startedBy: PICKER_ID, startedByName: "Hoàng Anh Tuấn" }),
    ]);
    const row = (await screen.findByText("SO-20261010-000431")).closest("tr") as HTMLElement;
    expect(PICKER_ID).toBe(STARTER_ID);
    // Người lấy + người kiểm đều là tên này (cùng một người)
    expect(within(row).getAllByText("Hoàng Anh Tuấn")).toHaveLength(2);
    expect(within(row).queryByText("Bạn")).toBeNull();
  });

  it("lọc Người lấy trên header cột: thu hẹp trang đang xem, chip 'Tìm trong cột', không gọi lại API; X trả lại", async () => {
    const user = userEvent.setup();
    const { get } = renderQueue([
      queueRow(),
      queueRow({
        taskId: "4a3d0b21-8c2e-4f66-8d1b-2e3f4a5b6c7d",
        orderNumber: "SO-20261010-000500",
        pickerName: "Lê Thu Hà",
      }),
    ]);
    await screen.findByText("SO-20261010-000500");
    const calls = queueCalls(get).length;
    await user.click(screen.getByRole("button", { name: `Lọc ${L.queueColumns.picker}` }));
    await user.type(
      await screen.findByPlaceholderText(L.filters.columnSearch(L.queueColumns.picker)),
      "thu ha",
    );
    await waitFor(() => expect(screen.queryByText("SO-20261010-000431")).toBeNull());
    expect(screen.getByText("SO-20261010-000500")).toBeInTheDocument();
    expect(screen.getByText(L.filters.pageScope)).toBeInTheDocument();
    expect(queueCalls(get)).toHaveLength(calls);
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: `Xoá ${L.filters.summaryColumnSearch}` }));
    expect(await screen.findByText("SO-20261010-000431")).toBeInTheDocument();
  });

  it("số đơn và mục Xem chi tiết là link sang trạm; bấm hàng → sang trạm kiểm thùng của task", async () => {
    const user = userEvent.setup();
    renderQueue([queueRow()]);
    await user.click(await screen.findByRole("button", { name: new RegExp(L.openStation) }));
    const open = await screen.findByRole("link", { name: "Xem chi tiết" });
    expect(open).toHaveAttribute(
      "href",
      "/admin/warehouse-map/HCM/packing/3f2c9a10-7b1d-4e55-9c0a-1d2e3f4a5b6c",
    );
    await user.keyboard("{Escape}");
    expect(screen.getByRole("link", { name: "SO-20261010-000431" })).toHaveAttribute(
      "href",
      "/admin/warehouse-map/HCM/packing/3f2c9a10-7b1d-4e55-9c0a-1d2e3f4a5b6c",
    );
    await user.click(screen.getByText("Chưa bắt đầu"));
    expect(push).toHaveBeenCalledWith(
      "/admin/warehouse-map/HCM/packing/3f2c9a10-7b1d-4e55-9c0a-1d2e3f4a5b6c",
    );
  });

  it("có ô tìm chính, không lọc kho; lọc trạng thái qua toolbar → gửi status + kho của tab, ghi URL, về trang đầu; Đặt lại bỏ lọc", async () => {
    const user = userEvent.setup();
    const { get, urls } = renderQueue([queueRow()]);
    await screen.findByText("SO-20261010-000431");
    expect(screen.getByRole("textbox", { name: L.filters.searchPlaceholder })).toBeInTheDocument();
    expect(searchOf(queueCalls(get)[0])).toBeUndefined();
    expect(screen.queryByRole("combobox", { name: L.filters.warehouse })).toBeNull();
    // Chưa lọc gì → viên Trạng thái không có X, nút Đặt lại bị khoá
    expect(screen.queryByRole("button", { name: `Xoá ${L.filters.status}` })).toBeNull();
    expect(screen.getByRole("button", { name: "Đặt lại" })).toBeDisabled();

    await pickStatus(user, L.statusFilter.IN_PROGRESS);
    await waitFor(() =>
      expect(queueCalls(get).at(-1)).toMatchObject({
        warehouseId: WAREHOUSE_ID,
        status: "IN_PROGRESS",
        page: 0,
      }),
    );
    expect(urls.at(-1)).toContain("status=IN_PROGRESS");
    expect(
      screen.getByRole("button", { name: `Xoá ${L.filters.status}` }).parentElement,
    ).toHaveTextContent(L.statusFilter.IN_PROGRESS);

    await user.click(screen.getByRole("button", { name: "Đặt lại" }));
    await waitFor(() => expect(urls.at(-1)).not.toContain("status="));
    expect(screen.getByRole("button", { name: "Đặt lại" })).toBeDisabled();
  });

  it("ô tìm chính: gõ → gửi BE `search` + kho + status sau debounce (một request), ghi ?q=, chip 'Tìm kiếm chính' X bỏ; Đặt lại bỏ cả ô tìm", async () => {
    const user = userEvent.setup();
    const { get, urls } = renderQueue([queueRow()]);
    await screen.findByText("SO-20261010-000431");
    const calls = queueCalls(get).length;
    await user.type(screen.getByRole("textbox", { name: L.filters.searchPlaceholder }), "lpn-8f2");
    await waitFor(() =>
      expect(queueCalls(get).at(-1)).toMatchObject({
        search: "lpn-8f2",
        warehouseId: WAREHOUSE_ID,
        status: "ALL",
        page: 0,
      }),
    );
    expect(queueCalls(get)).toHaveLength(calls + 1);
    expect(urls.at(-1)).toContain("q=lpn-8f2");
    expect(
      screen.getByRole("button", { name: `Xoá ${L.filters.summarySearch}` }).parentElement,
    ).toHaveTextContent("“lpn-8f2”");

    // Đặt lại xoá cả ô tìm
    await user.click(screen.getByRole("button", { name: "Đặt lại" }));
    // Quay về khoá truy vấn cũ (đã có trong cache) nên không nhất thiết có request mới
    await waitFor(() => expect(urls.at(-1)).not.toContain("q="));
    expect(screen.getByRole("textbox", { name: L.filters.searchPlaceholder })).toHaveValue("");
  });

  it("?q= trên URL mở sẵn ô tìm; tìm không ra → câu 'Không tìm thấy' kèm chữ đã gõ, Bỏ bộ lọc trả lại hàng chờ", async () => {
    const user = userEvent.setup();
    const { get } = renderQueue(
      (params) => bePage((params as { search?: string }).search ? [] : [queueRow()]),
      IDENTITIES.warehouseStaff,
      "?q=khong-co",
    );
    expect(await screen.findByText(L.filters.searchNoMatchTitle("khong-co"))).toBeInTheDocument();
    expect(screen.getByText(L.filters.searchNoMatchDescription)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: L.filters.searchPlaceholder })).toHaveValue(
      "khong-co",
    );
    expect(queueCalls(get)[0]).toMatchObject({ search: "khong-co" });
    await user.click(screen.getByRole("button", { name: L.clearFilters }));
    expect(await screen.findByText("SO-20261010-000431")).toBeInTheDocument();
  });

  it("lọc 'Đang chờ' gửi status=QUEUED, 'Đã kiểm xong' gửi status=COMPLETED", async () => {
    const user = userEvent.setup();
    const { get } = renderQueue([queueRow()]);
    await screen.findByText("SO-20261010-000431");
    await pickStatus(user, L.statusFilter.QUEUED);
    await waitFor(() => expect(queueCalls(get).at(-1)).toMatchObject({ status: "QUEUED" }));
    await pickStatus(user, L.statusFilter.COMPLETED);
    await waitFor(() => expect(queueCalls(get).at(-1)).toMatchObject({ status: "COMPLETED" }));
  });

  it("BE nhận một trạng thái: chọn mục khác thay mục cũ; X trên chip bỏ lọc", async () => {
    const user = userEvent.setup();
    const { get, urls } = renderQueue([queueRow()]);
    await screen.findByText("SO-20261010-000431");
    await pickStatus(user, L.statusFilter.PENDING);
    await pickStatus(user, L.statusFilter.IN_PROGRESS);
    await waitFor(() => expect(queueCalls(get).at(-1)).toMatchObject({ status: "IN_PROGRESS" }));
    await user.click(screen.getByRole("button", { name: `Xoá ${L.filters.status}` }));
    await waitFor(() => expect(urls.at(-1)).not.toContain("status="));
  });

  it("chưa có đơn nào → EmptyState; lọc không ra → EmptyState khác kèm nút Bỏ bộ lọc", async () => {
    const user = userEvent.setup();
    renderQueue([]);
    expect(await screen.findByText(L.emptyTitle)).toBeInTheDocument();
    await pickStatus(user, L.statusFilter.IN_PROGRESS);
    expect(await screen.findByText(UI_LABELS.emptyList.noResultsTitle)).toBeInTheDocument();
    // Thanh lọc dùng "Đặt lại" — nút "Bỏ bộ lọc" chỉ còn trong EmptyState
    await user.click(screen.getByRole("button", { name: L.clearFilters }));
    expect(await screen.findByText(L.emptyTitle)).toBeInTheDocument();
  });

  it("lỗi tải: báo + Thử lại gọi lại API", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = userEvent.setup();
    let attempts = 0;
    renderQueue(() => {
      attempts += 1;
      if (attempts === 1) throw new ApiError(500, "INTERNAL_ERROR", "boom");
      return bePage([queueRow()]);
    });
    await user.click(await screen.findByRole("button", { name: UI_LABELS.common.retry }));
    expect(await screen.findByText("SO-20261010-000431")).toBeInTheDocument();
  });

  it("thiếu fulfillment-packages:READ (có VIEW_PAGE) → không gọi API hàng chờ, báo không có quyền xem", async () => {
    const identity = { permissions: ["fulfillment-packages:VIEW_PAGE" as const] };
    const { get } = renderQueue([queueRow()], identity);
    expect(await screen.findByText(UI_LABELS.loadError.noReadTitle)).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === QUEUE_PATH)).toBe(false);
  });

  it("điều phối đơn theo seed BE không có packages:VIEW_PAGE → bị chặn ở cổng route", async () => {
    renderQueue([queueRow()], IDENTITIES.orderCoordinator);
    expect(await screen.findByText(UI_LABELS.loadError.forbiddenTitle)).toBeInTheDocument();
  });
});

describe("CartonCheckQueue — đơn đang treo (WF4-K2)", () => {
  it("đơn treo vẫn nằm trong hàng chờ, kèm lý do treo; đơn không treo không có dòng đó", async () => {
    renderQueue([
      queueRow({ taskId: "t-held", orderNumber: "SO-HELD", holdReason: "PAYMENT" }),
      queueRow({ taskId: "t-free", orderNumber: "SO-FREE" }),
    ]);
    expect(await screen.findByText("SO-HELD")).toBeInTheDocument();
    expect(screen.getByText(L.hold.queueBadge("Vấn đề thanh toán"))).toBeInTheDocument();
    expect(screen.getByText("SO-FREE")).toBeInTheDocument();
    expect(screen.getAllByText(/^Treo:/)).toHaveLength(1);
  });
});

describe("Hàng chờ kiểm thùng — làm nổi đơn vừa lấy xong (WF04)", () => {
  it("?highlight=<taskId> (nút 'Kiểm thùng →' của toast) làm nổi đúng đơn, đơn khác không nổi", async () => {
    renderQueue(
      [
        queueRow({ taskId: "t-new", orderNumber: "SO-NEW" }),
        queueRow({ taskId: "t-old", orderNumber: "SO-OLD" }),
      ],
      IDENTITIES.warehouseStaff,
      "?highlight=t-new",
    );
    const flagged = (await screen.findByText("SO-NEW")).closest("tr") as HTMLElement;
    await waitFor(() => expect(flagged).toHaveAttribute("data-row-highlight", "on"));
    expect(screen.getByText("SO-OLD").closest("tr")).not.toHaveAttribute("data-row-highlight");
  });
});
