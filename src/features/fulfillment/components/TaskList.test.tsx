import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import {
  FULFILLMENT_COLUMNS,
  FULFILLMENT_ERROR_MESSAGES,
  STORAGE_KEYS,
  TOAST_MESSAGES,
  UI_LABELS,
} from "@/constants";
import { ApiError } from "@/lib/api/error";
import { toast } from "@/components/shared/Toast";
import { clickRowAction, openRowMenu } from "@/test/ui-actions";

import {
  IDENTITIES,
  mockFulfillmentApi,
  patchCmdk,
  pickSelectOption,
  renderFulfillmentScreen,
} from "../__fixtures__/render";
import {
  ORDER_ID,
  OTHER_PICKER_ID,
  PICKER_ID,
  TASK_ID,
  apiTask,
  WAREHOUSE_ID,
  assignees,
  bePage,
  taskCandidate,
} from "../__fixtures__/task";
import { openOrderList } from "../__fixtures__/order-combobox";
import { CreateTaskDialog } from "./assign/CreateTaskDialog";
import { PickingList } from "./TaskList";

import type { TestIdentity } from "../__fixtures__/render";
import type { FulfillmentTaskApiDto } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

beforeAll(patchCmdk);

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const { fulfillment, loadError } = UI_LABELS;
const FILTER = fulfillment.filter;
const FIELD = fulfillment.field;
const HELD_ID = "aaaaaaaa-0000-4000-8000-00000000000a";
/** Người không còn trong danh sách người của kho (`assignees`) — lọc từ link cũ. */
const GONE_USER_ID = "bbbbbbbb-0000-4000-8000-00000000000b";
/** Trạng thái là một cột của bảng "Bộ lọc" (backoffice-erp-ui A3–A4). */
const STATUS_TOOL = "Bộ lọc";
const COLUMNS_TOOL = "Chọn cột hiển thị";
const ASSIGNEE_FILTER = `Lọc ${FILTER.assignee}`;
/** Viên cấu hình (`controlsIn="summary"`): "Nhãn **Giá trị**"; đang bật thì có nút X "Xoá <nhãn>". */
const pill = (label: string, value: string) =>
  screen.queryByText((_, el) => el?.tagName === "SPAN" && el.textContent === `${label}${value}`);
const pillClear = (label: string) => screen.queryByRole("button", { name: `Xoá ${label}` });

const OTHER_WAREHOUSE_ID = "wh-hn-0002";
const WAREHOUSES = [
  { id: WAREHOUSE_ID, prefix: "HCM", name: "Kho Hồ Chí Minh", status: "ACTIVE" },
  { id: OTHER_WAREHOUSE_ID, prefix: "HN", name: "Kho Hà Nội", status: "ACTIVE" },
];

function renderList(
  ui: React.ReactElement,
  identity: TestIdentity,
  tasks: FulfillmentTaskApiDto[] = [apiTask()],
  options: { searchParams?: string; list?: (params: unknown) => unknown } = {},
) {
  const spies = mockFulfillmentApi(
    identity,
    {
      "/fulfillment/tasks": options.list ?? (() => bePage(tasks)),
      "/warehouses": () => bePage(WAREHOUSES),
      "/fulfillment/task-candidates": () => bePage([taskCandidate]),
      "/fulfillment/assignees": () => assignees,
    },
    {},
    {
      [`/fulfillment/tasks/${TASK_ID}/assignment`]: (_params, body) => ({
        ...apiTask(),
        ...(body as object),
      }),
    },
  );
  const urls: string[] = [];
  renderFulfillmentScreen(ui, undefined, options.searchParams, ({ queryString }) => {
    urls.push(queryString);
  });
  return { ...spies, urls };
}

/** Dòng của task (theo link mã task) — khoanh vùng menu "⋯" của dòng đó. */
const rowOf = (code: string) => {
  const row = screen.getByRole("link", { name: code }).closest("tr");
  if (!row) throw new Error(`Không thấy dòng task ${code}`);
  return row;
};

const listCalls = (get: ReturnType<typeof mockFulfillmentApi>["get"]) =>
  get.mock.calls.filter(([url]) => url === "/fulfillment/tasks");
const lastListParams = (get: ReturnType<typeof mockFulfillmentApi>["get"]) =>
  (listCalls(get).at(-1)?.[1] as { params?: Record<string, unknown> } | undefined)?.params;

describe("PickingList — danh sách task theo BE (phân trang + lọc)", () => {
  it("NV kho theo seed BE: thấy task của mình, trạng thái theo tên BE, không có nút tạo / gán", async () => {
    const { get } = renderList(<PickingList />, IDENTITIES.warehouseStaff);

    const row = (await screen.findByRole("link", { name: "3F4A5B6C" })).closest("tr");
    expect(row).not.toBeNull();
    const cells = within(row as HTMLElement);
    // BE pick PENDING + pack PENDING → "Pending" (tên enum BE) → nhãn tiếng Việt ở cả 2 cột
    expect(cells.getAllByText("Chờ xử lý")).toHaveLength(2);
    expect(cells.getByText(fulfillment.self)).toBeInTheDocument();
    // Không có sales-orders:READ → hiện id đơn rút gọn, không gọi /orders
    expect(cells.getByText(ORDER_ID.slice(-8).toUpperCase())).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === "/orders")).toBe(false);
    expect(get.mock.calls.some(([url]) => url === "/identity/users")).toBe(false);

    // BE chỉ nhận page + size
    const listCall = get.mock.calls.find(([url]) => url === "/fulfillment/tasks");
    expect(listCall?.[1]).toMatchObject({ params: { page: 0, size: 15 } });
    expect(screen.queryByRole("button", { name: fulfillment.action.createAria })).toBeNull();
    expect(screen.queryByRole("button", { name: /Gán lại/ })).toBeNull();
  });

  it("cột Đơn hiện orderNumber của task, không gọi /orders kể cả khi có sales-orders:READ", async () => {
    const { get } = renderList(<PickingList />, IDENTITIES.orderCoordinator, [
      apiTask({ orderNumber: "SO-20261010-000431" }),
    ]);
    expect(await screen.findByText("SO-20261010-000431")).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === "/orders")).toBe(false);
  });

  it("có ô tìm kiếm chính, không có lọc kho (kho của tab); có lọc trạng thái", async () => {
    const { get } = renderList(<PickingList />, IDENTITIES.warehouseManager);
    await screen.findByRole("link", { name: "3F4A5B6C" });
    expect(screen.getByRole("textbox", { name: FILTER.searchPlaceholder })).toBeInTheDocument();
    // Chưa gõ gì → không gửi `search`
    expect(lastListParams(get)).not.toHaveProperty("search");
    expect(screen.queryByRole("combobox", { name: FILTER.warehouse })).toBeNull();
    expect(lastListParams(get)).toMatchObject({ warehouseId: WAREHOUSE_ID });
    expect(screen.getByRole("link", { name: "3F4A5B6C" })).toHaveAttribute(
      "href",
      `/admin/warehouse-map/HCM/picking/${TASK_ID}`,
    );
    expect(screen.getByRole("button", { name: STATUS_TOOL })).toBeInTheDocument();
    expect(screen.getByText(/Đang xem: mọi nhiệm vụ của kho/)).toBeInTheDocument();
  });

  it("lọc Mã task trên header cột: gửi BE `search`, chip 'Tìm trong cột'; X trả lại dòng", async () => {
    const user = userEvent.setup();
    const { get } = renderList(<PickingList />, IDENTITIES.warehouseStaff);
    await screen.findByRole("link", { name: "3F4A5B6C" });
    await user.click(screen.getByRole("button", { name: `Lọc ${FIELD.task}` }));
    await user.type(
      await screen.findByPlaceholderText(FILTER.columnSearch(FIELD.task)),
      "khong-co",
    );
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "3F4A5B6C" })).not.toBeInTheDocument(),
    );
    expect(screen.getByText(FILTER.noMatchTitle)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(FILTER.pageScope))).toBeInTheDocument();
    // WF-04 #13: BE tìm trên toàn bộ danh sách (mã task hoặc số đơn), không chỉ trang đang xem
    await waitFor(() => expect(lastListParams(get)).toMatchObject({ search: "khong-co" }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: `Xoá ${FILTER.summaryColumnSearch}` }));
    expect(await screen.findByRole("link", { name: "3F4A5B6C" })).toBeInTheDocument();
  });

  it("ô tìm chính: gõ → gửi BE `search` sau debounce (một request, không mỗi phím), ghi ?q=, chip 'Tìm kiếm chính' X bỏ", async () => {
    const user = userEvent.setup();
    const { get, urls } = renderList(<PickingList />, IDENTITIES.warehouseManager);
    await screen.findByRole("link", { name: "3F4A5B6C" });
    const calls = listCalls(get).length;
    await user.type(screen.getByRole("textbox", { name: FILTER.searchPlaceholder }), "pk-2026");
    await waitFor(() => expect(lastListParams(get)).toMatchObject({ search: "pk-2026", page: 0 }));
    // 7 phím nhưng chỉ một lần gọi mới
    expect(listCalls(get)).toHaveLength(calls + 1);
    expect(urls.at(-1)).toContain("q=pk-2026");
    expect(pill(FILTER.summarySearch, "“pk-2026”")).toBeInTheDocument();
    await user.click(pillClear(FILTER.summarySearch)!);
    // Bỏ tìm → quay về khoá truy vấn cũ (đã có trong cache), nên không nhất thiết có request mới
    await waitFor(() => expect(urls.at(-1)).not.toContain("q="));
    expect(pill(FILTER.summarySearch, "“pk-2026”")).toBeNull();
    expect(screen.getByRole("textbox", { name: FILTER.searchPlaceholder })).toHaveValue("");
  });

  it("?q= trên URL mở sẵn ô tìm và gửi `search`; cùng bộ lọc trạng thái", async () => {
    const { get } = renderList(<PickingList />, IDENTITIES.warehouseManager, [apiTask()], {
      searchParams: "?q=SO-2026&status=PICKING",
    });
    await screen.findByRole("link", { name: "3F4A5B6C" });
    expect(screen.getByRole("textbox", { name: FILTER.searchPlaceholder })).toHaveValue("SO-2026");
    expect(lastListParams(get)).toMatchObject({
      search: "SO-2026",
      status: "PICKING",
      warehouseId: WAREHOUSE_ID,
    });
  });

  it("tìm không ra → câu 'Không tìm thấy' kèm chữ đã gõ + Bỏ lọc xoá luôn ô tìm", async () => {
    const user = userEvent.setup();
    renderList(<PickingList />, IDENTITIES.warehouseManager, [], {
      searchParams: "?q=khong-co",
    });
    expect(await screen.findByText(FILTER.searchNoMatchTitle("khong-co"))).toBeInTheDocument();
    expect(screen.getByText(FILTER.searchNoMatchDescription)).toBeInTheDocument();
    expect(screen.queryByText("Chưa có nhiệm vụ lấy hàng")).toBeNull();
    await user.click(screen.getByRole("button", { name: FILTER.clear }));
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: FILTER.searchPlaceholder })).toHaveValue(""),
    );
  });

  it("ghi chú phạm vi theo mã quyền: oversight → mọi task; còn lại (kể cả QC — BE bỏ phạm vi design-reverification) → của mình", async () => {
    renderList(<PickingList />, IDENTITIES.warehouseStaff);
    await screen.findByRole("link", { name: "3F4A5B6C" });
    expect(screen.getByText(/Đang xem: nhiệm vụ được gán cho bạn/)).toBeInTheDocument();
    cleanup();

    renderList(<PickingList />, {
      permissions: [...IDENTITIES.qcStaff.permissions, "fulfillment-pick-lists:VIEW_PAGE" as const],
    });
    await screen.findByRole("link", { name: "3F4A5B6C" });
    expect(screen.getByText(/Đang xem: nhiệm vụ được gán cho bạn/)).toBeInTheDocument();
    expect(screen.queryByText(/kiện đang bị giữ do lệch thiết kế/)).toBeNull();
  });

  it("quản lý kho: hiện số đơn, tên người được gán (assignedUserName), gán lại lấy danh sách theo kho rồi gửi PUT", async () => {
    const user = userEvent.setup();
    const { get, put } = renderList(<PickingList />, IDENTITIES.warehouseManager, [
      apiTask({
        orderNumber: "SO-20261010-000431",
        assignedUserId: OTHER_PICKER_ID,
        assignedUserName: "Nguyễn Văn Đạt",
      }),
    ]);

    expect(await screen.findByText("SO-20261010-000431")).toBeInTheDocument();
    expect(await screen.findByText("Nguyễn Văn Đạt")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: fulfillment.action.createAria })).toBeInTheDocument();

    await clickRowAction(user, fulfillment.action.assign, rowOf("3F4A5B6C"));
    const dialog = await screen.findByRole("dialog");
    await pickSelectOption(user, "Người được gán", /Hoàng Anh Tuấn/);
    // Danh sách người nhận lấy theo kho của task, không qua /identity/users
    const assigneeCall = get.mock.calls.find(([url]) => url === "/fulfillment/assignees");
    expect(assigneeCall?.[1]).toMatchObject({ params: { warehouseId: WAREHOUSE_ID } });
    expect(get.mock.calls.some(([url]) => url === "/identity/users")).toBe(false);
    await user.click(within(dialog).getByRole("button", { name: fulfillment.action.assign }));

    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(put.mock.calls[0]).toEqual([
      `/fulfillment/tasks/${TASK_ID}/assignment`,
      { assignedUserId: assignees[0]?.userId },
    ]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("chọn lại đúng người đang được gán → khoá nút gửi và nói rõ lý do", async () => {
    const user = userEvent.setup();
    const { put } = renderList(<PickingList />, IDENTITIES.warehouseManager, [
      apiTask({ assignedUserId: OTHER_PICKER_ID }),
    ]);

    await screen.findByRole("link", { name: "3F4A5B6C" });
    await clickRowAction(user, fulfillment.action.assign, rowOf("3F4A5B6C"));
    const dialog = await screen.findByRole("dialog");
    await pickSelectOption(user, "Người được gán", /Nguyễn Văn Đạt/);
    expect(within(dialog).getByRole("alert")).toHaveTextContent(fulfillment.alreadyAssigned);
    expect(within(dialog).getByRole("button", { name: fulfillment.action.assign })).toBeDisabled();
    expect(put).not.toHaveBeenCalled();
  });

  it("quản lý kho theo seed BE (không có identity-users:READ): vẫn chọn được người nhận từ /fulfillment/assignees và gán lại được", async () => {
    const user = userEvent.setup();
    const { get, put } = renderList(<PickingList />, IDENTITIES.warehouseManager, [
      apiTask({ assignedUserId: OTHER_PICKER_ID }),
    ]);

    await screen.findByRole("link", { name: "3F4A5B6C" });
    await clickRowAction(user, fulfillment.action.assign, rowOf("3F4A5B6C"));
    const dialog = await screen.findByRole("dialog");
    await pickSelectOption(user, "Người được gán", /Hoàng Anh Tuấn/);
    expect(within(dialog).queryByText(fulfillment.noAssignTitle)).toBeNull();
    expect(get.mock.calls.some(([url]) => url === "/identity/users")).toBe(false);
    await user.click(within(dialog).getByRole("button", { name: fulfillment.action.assign }));
    await waitFor(() => expect(put).toHaveBeenCalled());
  });

  it("có quyền tạo task nhưng thiếu fulfillment-task-assignment:UPDATE: dialog báo thiếu quyền chọn người nhận, khoá nút gửi", async () => {
    const user = userEvent.setup();
    const { get } = renderList(
      <PickingList />,
      {
        permissions: IDENTITIES.warehouseManager.permissions.filter(
          (code) => code !== "fulfillment-task-assignment:UPDATE",
        ),
      },
      [],
    );

    await user.click(await screen.findByRole("button", { name: fulfillment.action.createAria }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(fulfillment.noAssignTitle)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: fulfillment.action.create })).toBeDisabled();
    expect(get.mock.calls.some(([url]) => url === "/fulfillment/assignees")).toBe(false);
  });

  it("điều phối đơn: gán được task còn Pending, không gán task đang lấy hàng", async () => {
    const user = userEvent.setup();
    renderList(<PickingList />, IDENTITIES.orderCoordinator, [
      apiTask(),
      apiTask({ taskId: HELD_ID, pickStatus: "PICKING" }),
    ]);
    await screen.findByRole("link", { name: "3F4A5B6C" });
    const offered: boolean[] = [];
    for (const trigger of screen.getAllByRole("button", { name: /^Thao tác — task/ })) {
      await user.click(trigger);
      const menu = await screen.findByRole("dialog");
      offered.push(
        within(menu).queryByRole("button", { name: fulfillment.action.assign }) !== null,
      );
      await user.keyboard("{Escape}");
    }
    expect(offered).toEqual([true, false]);
  });

  it("QC theo seed BE không có VIEW_PAGE → bị chặn ở cổng route, không gọi API task", async () => {
    const { get } = renderList(<PickingList />, IDENTITIES.qcStaff);
    expect(await screen.findByText(loadError.forbiddenTitle)).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === "/fulfillment/tasks")).toBe(false);
  });

  it("chưa có task → EmptyState riêng trong bảng (header vẫn hiện); nút tạo chỉ có một, trên thanh breadcrumb", async () => {
    renderList(<PickingList />, IDENTITIES.warehouseManager, []);
    expect(await screen.findByText("Chưa có nhiệm vụ lấy hàng")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: fulfillment.field.order })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: fulfillment.action.createAria })).toHaveLength(1);
  });

  it("NV kho chưa có task → EmptyState không có nút tạo", async () => {
    renderList(<PickingList />, IDENTITIES.warehouseStaff, []);
    expect(await screen.findByText("Chưa có nhiệm vụ lấy hàng")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: fulfillment.action.createAria })).toBeNull();
  });
});

describe("Tạo task lấy hàng", () => {
  /** Mở dialog, chọn đơn + người được gán (Hoàng Anh Tuấn = PICKER_ID) rồi gửi. */
  async function createTask(created: FulfillmentTaskApiDto) {
    const user = userEvent.setup();
    const success = vi.spyOn(toast, "success").mockImplementation(() => "");
    const warning = vi.spyOn(toast, "warning").mockImplementation(() => "");
    const spies = mockFulfillmentApi(
      // Quản lý kho theo seed BE: không có sales-orders:READ — vẫn chọn được đơn qua task-candidates
      IDENTITIES.warehouseManager,
      {
        "/fulfillment/tasks": () => bePage([]),
        "/fulfillment/task-candidates": () => bePage([taskCandidate]),
        "/fulfillment/assignees": () => assignees,
      },
      { "/fulfillment/tasks": () => created },
    );
    renderFulfillmentScreen(<PickingList />);

    await user.click(await screen.findByRole("button", { name: fulfillment.action.createAria }));
    const dialog = await screen.findByRole("dialog");
    // Mỗi lựa chọn: số đơn, tên khách, số dòng / số lượng, ngày đặt
    await openOrderList(user);
    const option = await screen.findByRole("option", { name: /SO-20261010-000431/ });
    expect(option).toHaveTextContent("Nguyễn Hoài Nam");
    expect(option).toHaveTextContent("2 dòng · 5 sản phẩm");
    expect(option).toHaveTextContent("Đặt 09/10/2026");
    await user.click(option);
    await pickSelectOption(user, "Người được gán", /Hoàng Anh Tuấn/);
    await user.click(within(dialog).getByRole("button", { name: fulfillment.action.create }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    return { ...spies, success, warning };
  }

  it("gửi đúng `CreateTaskRequest` (đích mặc định DISPATCH, không kèm khu chờ xuất) và báo đã tạo", async () => {
    const { post, success, warning } = await createTask(apiTask());
    expect(post).toHaveBeenCalledWith("/fulfillment/tasks", {
      orderId: ORDER_ID,
      assignedUserId: assignees[0]?.userId,
      destination: "DISPATCH",
    });
    expect(success).toHaveBeenCalledWith(TOAST_MESSAGES.fulfillment.created);
    expect(warning).not.toHaveBeenCalled();
  });

  it("danh sách đơn đọc từ task-candidates, không gọi GET /orders ở dialog", async () => {
    const { get } = await createTask(apiTask());
    const urls = get.mock.calls.map(([url]) => url);
    expect(urls).toContain("/fulfillment/task-candidates");
    // /orders chỉ còn dùng cho cột số đơn của danh sách (khi có sales-orders:READ) — quản lý kho thì không
    expect(urls).not.toContain("/orders");
    expect(get).toHaveBeenCalledWith(
      "/fulfillment/task-candidates",
      expect.objectContaining({
        // Chỉ đơn xuất từ kho của tab (BE lọc theo warehouseId)
        params: expect.objectContaining({ page: 0, size: 200, warehouseId: WAREHOUSE_ID }),
      }),
    );
  });

  it("đơn đã có task (BE trả task cũ gán cho người khác, vẫn 201) → cảnh báo, không báo đã tạo", async () => {
    const { success, warning } = await createTask(apiTask({ assignedUserId: OTHER_PICKER_ID }));
    expect(warning).toHaveBeenCalledWith(TOAST_MESSAGES.fulfillment.alreadyExists);
    expect(success).not.toHaveBeenCalled();
  });
});

describe("Tạo task lấy hàng — danh sách đơn chờ xuất kho", () => {
  async function openDialog(
    candidates: () => unknown,
    identity: TestIdentity = IDENTITIES.warehouseManager,
  ) {
    const user = userEvent.setup();
    mockFulfillmentApi(identity, {
      "/fulfillment/tasks": () => bePage([]),
      "/fulfillment/assignees": () => assignees,
      "/fulfillment/task-candidates": candidates,
    });
    renderFulfillmentScreen(<PickingList />);
    await user.click(await screen.findByRole("button", { name: fulfillment.action.createAria }));
    return { user, dialog: await screen.findByRole("dialog") };
  }

  it("báo lỗi kèm nút Thử lại ngay trong dialog; thử lại thành công thì chọn được đơn", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let failing = true;
    const { user, dialog } = await openDialog(() => {
      if (failing) throw new ApiError(500, "INTERNAL_ERROR", "boom");
      return bePage([taskCandidate]);
    });
    expect(
      await within(dialog).findByText(/Không tải được danh sách đơn hàng chờ xuất kho/),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: fulfillment.action.create })).toBeDisabled();

    failing = false;
    await user.click(within(dialog).getByRole("button", { name: UI_LABELS.common.retry }));
    expect(await within(dialog).findByRole("combobox", { name: "Đơn hàng" })).toBeInTheDocument();
    expect(within(dialog).queryByText(/Không tải được danh sách đơn hàng/)).toBeNull();
  });

  it("403 OUT_OF_DATA_SCOPE → thông báo kho ngoài phạm vi, không có nút Thử lại", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { dialog } = await openDialog(() => {
      throw new ApiError(403, "OUT_OF_DATA_SCOPE", "outside");
    });
    expect(
      await within(dialog).findByText(FULFILLMENT_ERROR_MESSAGES.OUT_OF_DATA_SCOPE),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: UI_LABELS.common.retry })).toBeNull();
    expect(within(dialog).getByRole("button", { name: fulfillment.action.create })).toBeDisabled();
  });

  it("403 FORBIDDEN → thông báo thiếu quyền tạo task", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { dialog } = await openDialog(() => {
      throw new ApiError(403, "FORBIDDEN", "denied");
    });
    expect(
      await within(dialog).findByText(FULFILLMENT_ERROR_MESSAGES.candidatesForbidden),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: UI_LABELS.common.retry })).toBeNull();
  });

  it("không có đơn nào chờ → EmptyState, khoá nút gửi", async () => {
    const { dialog } = await openDialog(() => bePage([]));
    expect(await within(dialog).findByText(fulfillment.candidate.emptyTitle)).toBeInTheDocument();
    expect(within(dialog).queryByRole("combobox", { name: "Đơn hàng" })).toBeNull();
    expect(within(dialog).getByRole("button", { name: fulfillment.action.create })).toBeDisabled();
  });

  it("đơn dài hơn một trang → nhắc chỉ hiện đơn cũ nhất", async () => {
    const { dialog } = await openDialog(() => ({
      ...bePage([taskCandidate], 0, 200),
      totalElements: 320,
      totalPages: 2,
      hasNext: true,
    }));
    expect(
      await within(dialog).findByText(fulfillment.candidate.truncated(1, 320)),
    ).toBeInTheDocument();
  });

  it("thiếu fulfillment-task-assignment:CREATE → dialog báo thiếu quyền, không gọi task-candidates", async () => {
    const get = mockFulfillmentApi(
      {
        permissions: IDENTITIES.warehouseManager.permissions.filter(
          (code) => code !== "fulfillment-task-assignment:CREATE",
        ),
      },
      { "/fulfillment/task-candidates": () => bePage([taskCandidate]) },
    ).get;
    renderFulfillmentScreen(<CreateTaskDialog warehouseId={WAREHOUSE_ID} onClose={vi.fn()} />);
    expect(await screen.findByText(fulfillment.noCreateTitle)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: fulfillment.action.create })).toBeDisabled();
    expect(get.mock.calls.some(([url]) => url === "/fulfillment/task-candidates")).toBe(false);
  });
});

describe("PickingList — lọc trạng thái / kho / người được gán (URL, BE SCRUM-466)", () => {
  it("?status=PICKING → gửi status + kho của tab; badge Trạng thái, không có badge Kho", async () => {
    const { get } = renderList(<PickingList />, IDENTITIES.warehouseManager, [apiTask()], {
      searchParams: "?status=PICKING",
    });
    await screen.findByRole("link", { name: "3F4A5B6C" });
    expect(lastListParams(get)).toMatchObject({ status: "PICKING", warehouseId: WAREHOUSE_ID });
    await waitFor(() => expect(pill(FILTER.status, "Đang lấy hàng")).toBeInTheDocument());
    expect(pillClear(FILTER.status)).toBeInTheDocument();
    expect(pillClear(FILTER.warehouse)).toBeNull();
  });

  it("?assignee= → nút lọc trên header Người được gán bật, chip hiện tên từ danh sách người của kho, X bỏ lọc", async () => {
    const user = userEvent.setup();
    const task = apiTask({ assignedUserId: OTHER_PICKER_ID, assignedUserName: "Lê Thị Hoa" });
    const { get } = renderList(<PickingList />, IDENTITIES.warehouseManager, [task], {
      searchParams: `?assignee=${OTHER_PICKER_ID}`,
    });
    await waitFor(() =>
      expect(lastListParams(get)).toMatchObject({ assignedUserId: OTHER_PICKER_ID }),
    );
    // Kho của tab đã biết → tên lấy từ danh sách người của kho (không cần tên trên task)
    await waitFor(() => expect(pill(FILTER.assignee, "Nguyễn Văn Đạt")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: ASSIGNEE_FILTER })).toBeInTheDocument();
    // Không lộ id người dùng ở header lẫn badge "Cấu hình"
    expect(screen.queryByText(OTHER_PICKER_ID, { exact: false })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: `Xoá ${FILTER.assignee}` }));
    await waitFor(() => expect(lastListParams(get)).not.toHaveProperty("assignedUserId"));
    // Hết lọc → viên về "Tất cả người", không còn nút X
    expect(pill(FILTER.assignee, FILTER.allAssignees)).toBeInTheDocument();
    expect(pillClear(FILTER.assignee)).not.toBeInTheDocument();
  });

  it("?assignee= người không còn trong kho, không còn task → header vẫn có nút lọc, nhãn người đang lọc, không hiện id", async () => {
    const user = userEvent.setup();
    const { get } = renderList(<PickingList />, IDENTITIES.warehouseManager, [], {
      searchParams: `?assignee=${GONE_USER_ID}`,
    });
    expect(await screen.findByText(FILTER.noMatchTitle)).toBeInTheDocument();
    await waitFor(() => expect(pill(FILTER.assignee, FILTER.filteredAssignee)).toBeInTheDocument());
    // Lọc ra 0 dòng vẫn giữ header (EmptyState nằm trong bảng) → còn chỗ đổi người
    await user.click(screen.getByRole("button", { name: ASSIGNEE_FILTER }));
    const current = await screen.findByRole("option", { name: FILTER.filteredAssignee });
    expect(within(current).getByRole("checkbox", { hidden: true })).toBeChecked();
    expect(screen.queryByText(GONE_USER_ID, { exact: false })).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: /Hoàng Anh Tuấn/ }));
    await waitFor(() => expect(lastListParams(get)).toMatchObject({ assignedUserId: PICKER_ID }));
  });

  it("NV kho không thấy lọc người được gán, không gọi danh sách người của kho", async () => {
    const { get } = renderList(<PickingList />, IDENTITIES.warehouseStaff);
    await screen.findByRole("link", { name: "3F4A5B6C" });
    expect(screen.queryByRole("button", { name: ASSIGNEE_FILTER })).toBeNull();
    expect(pill(FILTER.assignee, FILTER.allAssignees)).toBeNull();
    expect(get.mock.calls.some(([url]) => url === "/fulfillment/assignees")).toBe(false);
  });

  it("quản lý kho: chọn người ở header cột → gửi assignedUserId + ghi ?assignee= lên URL, về trang 1", async () => {
    const user = userEvent.setup();
    const { get, urls } = renderList(<PickingList />, IDENTITIES.warehouseManager, [apiTask()], {
      searchParams: "?page=2",
    });
    await screen.findByRole("link", { name: "3F4A5B6C" });
    await user.click(await screen.findByRole("button", { name: ASSIGNEE_FILTER }));
    // Ít người (≤ 10) → danh sách không có ô tìm, chọn thẳng
    expect(screen.queryByPlaceholderText(FILTER.assigneeSearch)).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: /Hoàng Anh Tuấn/ }));
    await waitFor(() =>
      expect(lastListParams(get)).toMatchObject({ assignedUserId: PICKER_ID, page: 0 }),
    );
    expect(urls.at(-1)).toContain(`assignee=${PICKER_ID}`);
    expect(urls.at(-1)).not.toContain("page=2");
    const assigneeCall = get.mock.calls.find(([url]) => url === "/fulfillment/assignees");
    expect(assigneeCall?.[1]).toMatchObject({ params: { warehouseId: WAREHOUSE_ID } });
  });

  it("lọc trạng thái qua công cụ toolbar → gửi một status + ghi ?status= lên URL; chọn mục khác thay mục cũ", async () => {
    const user = userEvent.setup();
    const { get, urls } = renderList(<PickingList />, IDENTITIES.warehouseStaff);
    await screen.findByRole("link", { name: "3F4A5B6C" });
    await user.click(screen.getByRole("button", { name: STATUS_TOOL }));
    await user.click(await screen.findByRole("option", { name: "Đang lấy hàng" }));
    await waitFor(() => expect(lastListParams(get)).toMatchObject({ status: "PICKING" }));
    expect(urls.at(-1)).toContain("status=PICKING");
    expect(pill(FILTER.status, "Đang lấy hàng")).toBeInTheDocument();
    // BE nhận MỘT trạng thái — chọn mục khác thay mục cũ
    await user.click(screen.getByRole("option", { name: "Chờ xử lý" }));
    await waitFor(() => expect(lastListParams(get)).toMatchObject({ status: "PENDING" }));
    expect(urls.at(-1)).toContain("status=PENDING");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Đặt lại" }));
    // Bỏ lọc → về khoá query ban đầu (đã có trong cache), không cần gọi lại — kiểm URL + chip
    await waitFor(() => expect(urls.at(-1)).not.toContain("status="));
    expect(pill(FILTER.status, FILTER.allStatuses)).toBeInTheDocument();
    expect(pillClear(FILTER.status)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đặt lại" })).toBeDisabled();
  });

  it("lọc ra 0 dòng → 'Không có task khớp bộ lọc' + Bỏ lọc, khác trạng thái chưa có task", async () => {
    const user = userEvent.setup();
    const { get } = renderList(<PickingList />, IDENTITIES.warehouseManager, [], {
      searchParams: "?status=PICKED",
    });
    expect(await screen.findByText(FILTER.noMatchTitle)).toBeInTheDocument();
    expect(screen.queryByText("Chưa có nhiệm vụ lấy hàng")).toBeNull();
    await user.click(screen.getByRole("button", { name: FILTER.clear }));
    await waitFor(() => expect(lastListParams(get)).not.toHaveProperty("status"));
  });

  it("?status=FOO → coi như không lọc", async () => {
    const { get } = renderList(<PickingList />, IDENTITIES.warehouseManager, [apiTask()], {
      searchParams: "?status=FOO",
    });
    await screen.findByRole("link", { name: "3F4A5B6C" });
    expect(lastListParams(get)).not.toHaveProperty("status");
    expect(pill(FILTER.status, FILTER.allStatuses)).toBeInTheDocument();
    expect(pillClear(FILTER.status)).not.toBeInTheDocument();
  });

  it("kho của tab ngoài phạm vi → 403 OUT_OF_DATA_SCOPE: câu báo + đường chọn kho khác", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderList(<PickingList />, IDENTITIES.warehouseManager, [], {
      list: () => {
        throw new ApiError(403, "OUT_OF_DATA_SCOPE", "Not authorised for this data");
      },
    });
    expect(await screen.findByText(FILTER.outOfScope)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Chọn kho khác" })).toHaveAttribute(
      "href",
      "/admin/warehouse-map",
    );
  });
});

describe("PickingList — ẩn hiện cột (data-table-mode-a §4.2)", () => {
  const header = (label: string) =>
    screen.queryByRole("columnheader", { name: new RegExp(`^${label}`) });

  it("tắt cột Người được gán → header biến mất, chip 5/9, X trả lại; cột Mã task khoá", async () => {
    const user = userEvent.setup();
    renderList(<PickingList />, IDENTITIES.warehouseManager);
    await screen.findByRole("link", { name: "3F4A5B6C" });
    // Cột chưa đổi → viên Cột hiển thị 6/9, chưa có nút X
    expect(pill(FILTER.columns, "6/9")).toBeInTheDocument();
    expect(pillClear(FILTER.columns)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: COLUMNS_TOOL }));
    // Cột mã task (link sang chi tiết) luôn hiện — không tắt được
    const locked = screen.getByRole("option", { name: FIELD.task });
    expect(locked).toHaveAttribute("aria-disabled", "true");
    await user.click(screen.getByRole("option", { name: FIELD.assignee }));
    expect(header(FIELD.assignee)).not.toBeInTheDocument();
    expect(header(FIELD.task)).toBeInTheDocument();
    expect(pill(FILTER.columns, "5/9")).toBeInTheDocument();
    expect(pillClear(FILTER.columns)).toBeInTheDocument();

    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: `Xoá ${FILTER.columns}` }));
    expect(header(FIELD.assignee)).toBeInTheDocument();
    expect(pill(FILTER.columns, "6/9")).toBeInTheDocument();
    expect(pillClear(FILTER.columns)).not.toBeInTheDocument();
  });

  it("cấu hình đã lưu có key lạ, thiếu cột khoá → bỏ key lạ, giữ Mã task + Thao tác", async () => {
    localStorage.setItem(
      STORAGE_KEYS.adminPickingConfig,
      JSON.stringify({ visibleColumns: [FULFILLMENT_COLUMNS.ORDER, "bogus"], pageSize: 15 }),
    );
    renderList(<PickingList />, IDENTITIES.warehouseManager);
    await screen.findByRole("link", { name: "3F4A5B6C" });
    await waitFor(() => expect(header(FIELD.assignee)).not.toBeInTheDocument());
    expect(header(FIELD.task)).toBeInTheDocument();
    expect(header(FIELD.order)).toBeInTheDocument();
    // Cột thao tác vẫn còn → nút gán lại vẫn có
    const menu = await openRowMenu(userEvent.setup(), rowOf("3F4A5B6C"));
    expect(
      within(menu).getByRole("button", { name: fulfillment.action.assign }),
    ).toBeInTheDocument();
    expect(pill(FILTER.columns, "2/9")).toBeInTheDocument();
  });
});
