import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ROUTES,
  DELAY_ALERT_LABELS,
  ORDER_PERMISSIONS,
  PRODUCTION_LABELS,
  PRODUCTION_ORDER_PERMISSIONS,
  STORAGE_KEYS,
} from "@/constants";
import { ApiError } from "@/lib/api/error";
import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";
import { clickRowAction, openRowMenu } from "@/test/ui-actions";

import { ProductionSchedule } from "../components/schedule/ProductionSchedule";
import {
  bePage,
  PRODUCER_ID,
  PRODUCTION_ACTORS,
  producerDto,
  productionOrder,
} from "../__fixtures__/production-order";
import { schedule, scheduledOrder, shortBatch } from "../__fixtures__/schedule";

import type { PermissionCode } from "@/lib/auth";
import type { mockProductionApi as MockApi } from "@/test/production-screen";
import type {
  ProductionSchedule as ProductionScheduleDto,
  ShortDeliveryBatch,
} from "../schedule-schemas";

const L = PRODUCTION_LABELS.schedule;
const D = PRODUCTION_LABELS.drawUp;
/** Tiêu đề mục kèm số dòng: "Dòng cần sản xuất (n)". */
const LINES_REGION = new RegExp(`^${D.linesTitle}`);

/**
 * Mặc định của trang là tab "Tất cả"; phần lớn test ở đây kiểm lịch nên mở sẵn tab "Cần lập" khi URL chưa chọn tab.
 * `DEFAULT_TAB` = để nguyên URL, thấy tab mặc định thật.
 */
const DEFAULT_TAB = "?";
const withTab = (search: string) => {
  if (search === DEFAULT_TAB) return "";
  if (search.includes("tab=")) return search;
  return search ? `${search}&tab=batches` : "?tab=batches";
};

function setup(permissions = PRODUCTION_ACTORS.coordinator, searchParams = "") {
  const spies = mockProductionApi(permissions, {
    get: {
      "/production-schedule": () => schedule(),
      "/producers": () => bePage([producerDto]),
    },
  });
  renderProductionScreen(<ProductionSchedule />, "u-test", withTab(searchParams));
  return spies;
}

function setupData(
  data: Partial<ProductionScheduleDto>,
  searchParams = "",
  permissions = PRODUCTION_ACTORS.coordinator,
) {
  const spies = mockProductionApi(permissions, {
    get: {
      "/production-schedule": () => schedule(data),
      "/producers": () => bePage([producerDto]),
    },
  });
  renderProductionScreen(<ProductionSchedule />, "u-test", withTab(searchParams));
  return spies;
}

type GetSpy = ReturnType<typeof MockApi>["get"];
const OTHER = "PRD-20261121-0002";
const ORDERS_TAB = "?tab=orders";
const tab = (name: string) => screen.getByRole("tab", { name: new RegExp(`^${name}`) });
/** Bảng của tab đang mở. */
const panel = () => screen.findByRole("tabpanel");
const scheduleCalls = (get: GetSpy) =>
  get.mock.calls.filter(([url]) => url === "/production-schedule").length;
const lastScheduleParams = (get: GetSpy) =>
  (
    get.mock.calls.filter(([url]) => url === "/production-schedule").at(-1)?.[1] as
      { params?: unknown } | undefined
  )?.params;

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("ProductionSchedule (docs 17 §4.12)", () => {
  describe("tab theo việc", () => {
    it("mở ở tab Tất cả (đứng đầu thanh tab) khi đọc được danh sách Đơn sản xuất; số đếm vẫn có trên hai tab còn lại", async () => {
      const { get } = setup(PRODUCTION_ACTORS.coordinator, DEFAULT_TAB);
      await waitFor(() => expect(tab(L.tabs.batches)).toHaveTextContent("1"));
      expect(screen.getAllByRole("tab").map((t) => t.textContent?.replace(/\d+$/, ""))).toEqual([
        L.tabs.all,
        L.tabs.batches,
        L.tabs.orders,
      ]);
      expect(tab(L.tabs.all)).toHaveAttribute("aria-selected", "true");
      expect(tab(L.tabs.orders)).toHaveTextContent("1");
      // Danh sách "Tất cả" dựng ngay, không chờ số đếm của lịch (không nhảy tab khi dữ liệu về)
      expect(get.mock.calls.some(([url]) => url === "/production-orders")).toBe(true);
    });

    describe("không đọc được danh sách Đơn sản xuất (không có tab Tất cả) → luật cũ", () => {
      const noList = PRODUCTION_ACTORS.coordinator.filter(
        (p) => p !== PRODUCTION_ORDER_PERMISSIONS.read,
      );

      it("lập được + có đợt cần lập → mở sẵn tab Cần lập, số đếm trên từng tab", async () => {
        setup(noList, DEFAULT_TAB);
        expect(await screen.findByText("SO-2026-0050")).toBeInTheDocument();
        expect(within(await panel()).getByText(DELAY_ALERT_LABELS.PO_NEEDED)).toBeInTheDocument();
        expect(screen.queryByRole("tab", { name: L.tabs.all })).toBeNull();
        expect(tab(L.tabs.batches)).toHaveAttribute("aria-selected", "true");
        expect(tab(L.tabs.batches)).toHaveTextContent("1");
        expect(tab(L.tabs.orders)).toHaveTextContent("1");
        expect(screen.queryByText("PRD-20261120-0001")).not.toBeInTheDocument();
      });

      it("không có đợt cần lập → mở sẵn tab Đơn sản xuất đang mở (không mở tab rỗng)", async () => {
        setupData({ shortBatches: [] }, DEFAULT_TAB, noList);
        expect(await screen.findByText("PRD-20261120-0001")).toBeInTheDocument();
        expect(tab(L.tabs.orders)).toHaveAttribute("aria-selected", "true");
      });

      it("không lập được (Sales Manager) → mở sẵn tab Đơn sản xuất đang mở", async () => {
        setup(
          PRODUCTION_ACTORS.salesManager.filter((p) => p !== PRODUCTION_ORDER_PERMISSIONS.read),
          DEFAULT_TAB,
        );
        expect(await screen.findByText("PRD-20261120-0001")).toBeInTheDocument();
        expect(screen.getByText(DELAY_ALERT_LABELS.AT_RISK)).toBeInTheDocument();
      });
    });

    it("tab nằm đầu trang, trước ô tìm kiếm (tab quyết định toolbar bên dưới)", async () => {
      setup();
      const tablist = await screen.findByRole("tablist", { name: L.pageTitle });
      const search = screen.getByRole("textbox", { name: L.searchPlaceholder });
      expect(
        tablist.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it("bấm tab → đổi bảng", async () => {
      const user = userEvent.setup();
      setup();
      await screen.findByText("SO-2026-0050");
      await user.click(tab(L.tabs.orders));
      expect(await screen.findByText("PRD-20261120-0001")).toBeInTheDocument();
      expect(screen.queryByText("SO-2026-0050")).not.toBeInTheDocument();
    });
  });

  it("đợt thiếu của đơn chưa chọn kho xuất → dòng hiện 'Chưa chọn kho xuất', màn không vỡ", async () => {
    const { shippingWarehouseId, shippingWarehouseCode, ...noWarehouse } = shortBatch();
    void shippingWarehouseId;
    void shippingWarehouseCode;
    setupData({ shortBatches: [noWarehouse as ShortDeliveryBatch] }, "?tab=batches");
    expect(await screen.findByText("SO-2026-0050")).toBeInTheDocument();
    expect(within(await panel()).getByText("Chưa chọn kho xuất")).toBeInTheDocument();
  });

  it("bộ lọc trên URL gửi đúng tham số cho BE", async () => {
    const { get } = setup(
      PRODUCTION_ACTORS.coordinator,
      "?alertsOnly=true&from=2026-12-01&to=2026-12-31",
    );
    await screen.findByText("SO-2026-0050");
    const call = get.mock.calls.find(([url]) => url === "/production-schedule");
    expect(call?.[1]).toMatchObject({
      params: { alertsOnly: true, from: "2026-12-01", to: "2026-12-31" },
    });
  });

  it("khoảng ngày ngược → báo lỗi, không gửi khoảng ngày lên BE", async () => {
    const { get } = setup(PRODUCTION_ACTORS.coordinator, "?from=2026-12-31&to=2026-12-01");
    expect(await screen.findByText(L.rangeInvalid)).toBeInTheDocument();
    await waitFor(() =>
      expect(get.mock.calls.some(([url]) => url === "/production-schedule")).toBe(true),
    );
    const call = get.mock.calls.find(([url]) => url === "/production-schedule");
    expect(call?.[1]).toMatchObject({ params: { from: undefined, to: undefined } });
  });

  it("ngày sai định dạng trên URL → không gửi lên BE", async () => {
    const { get } = setup(PRODUCTION_ACTORS.coordinator, "?from=2026-12-1&to=abc");
    await screen.findByText("SO-2026-0050");
    const call = get.mock.calls.find(([url]) => url === "/production-schedule");
    expect(call?.[1]).toMatchObject({ params: { from: undefined, to: undefined } });
    expect(screen.queryByText(L.rangeInvalid)).not.toBeInTheDocument();
  });

  it("lọc kho từ link khi không đọc được danh mục kho → nút lọc kho vẫn hiện, chip X bỏ lọc", async () => {
    const user = userEvent.setup();
    const { get } = setup(PRODUCTION_ACTORS.coordinator, `${ORDERS_TAB}&warehouseId=wh-000000009`);
    expect(
      within(await panel()).getByRole("button", { name: `Lọc ${L.column.warehouse}` }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: `Xoá ${L.warehouseFilter}` }));
    await waitFor(() => expect(lastScheduleParams(get)).toMatchObject({ warehouseId: undefined }));
  });

  it("search trong cột lọc dòng phía FE, hiện chip, không gọi lại BE", async () => {
    const user = userEvent.setup();
    const { get } = setupData(
      { productionOrders: [scheduledOrder(), scheduledOrder({ id: "po-2", code: OTHER })] },
      ORDERS_TAB,
    );
    await screen.findByText(OTHER);
    const calls = scheduleCalls(get);
    await user.click(within(await panel()).getByRole("button", { name: `Lọc ${L.column.code}` }));
    await user.type(screen.getByRole("textbox", { name: L.columnSearch(L.column.code) }), "0002");
    expect(screen.queryByText("PRD-20261120-0001")).not.toBeInTheDocument();
    expect(screen.getByText(OTHER)).toBeInTheDocument();
    expect(screen.getByText(L.summaryColumnSearch)).toHaveTextContent(
      `${L.summaryColumnSearch}${L.column.code} “0002”`,
    );
    expect(tab(L.tabs.orders)).toHaveTextContent("1");
    expect(scheduleCalls(get)).toBe(calls);
  });

  it("lọc đơn bán từ link không khớp → header vẫn hiện để chỉnh, chip X trả lại dòng", async () => {
    const user = userEvent.setup();
    setup(PRODUCTION_ACTORS.coordinator, `${ORDERS_TAB}&order=SO-2026-0050`);
    const orders = await panel();
    expect(await within(orders).findByText(L.filteredTitle)).toBeInTheDocument();
    expect(
      within(orders).getByRole("button", { name: `Lọc ${L.column.order}` }),
    ).toBeInTheDocument();
    expect(tab(L.tabs.orders)).toHaveTextContent("0");
    await user.click(screen.getByRole("button", { name: `Xoá ${L.summaryColumnSearch}` }));
    expect(await screen.findByText("PRD-20261120-0001")).toBeInTheDocument();
  });

  it("search chính lọc cả hai tab (đợt theo SKU)", async () => {
    const user = userEvent.setup();
    setup();
    await screen.findByText("SO-2026-0050");
    await user.type(screen.getByRole("textbox", { name: L.searchPlaceholder }), "CUS-BAG-009");
    expect(screen.getByText("SO-2026-0050")).toBeInTheDocument();
    expect(tab(L.tabs.batches)).toHaveTextContent("1");
    expect(tab(L.tabs.orders)).toHaveTextContent("0");
    // Tab mặc định không nhảy khi gõ tìm
    expect(tab(L.tabs.batches)).toHaveAttribute("aria-selected", "true");
  });

  it("chọn đơn vị sản xuất ở header → gửi producerId cho BE", async () => {
    const user = userEvent.setup();
    const { get } = setup(PRODUCTION_ACTORS.coordinator, ORDERS_TAB);
    await screen.findByText("PRD-20261120-0001");
    await user.click(
      within(await panel()).getByRole("button", { name: `Lọc ${L.column.producer}` }),
    );
    // Ít đơn vị (≤ 10) → danh sách không có ô tìm, chọn thẳng
    expect(screen.queryByPlaceholderText(L.optionSearch)).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: /IN-MINHPHAT · In Minh Phát/ }));
    await waitFor(() => expect(lastScheduleParams(get)).toMatchObject({ producerId: PRODUCER_ID }));
  });

  it("lọc trên header cột Cảnh báo → gửi alertsOnly, cùng state với Bộ lọc", async () => {
    const user = userEvent.setup();
    const { get } = setup();
    await screen.findByText("SO-2026-0050");
    const header = within(await panel()).getByRole("columnheader", { name: /^Cảnh báo/ });
    await user.click(within(header).getByRole("button", { name: `Lọc ${D.alerts}` }));
    await user.click(await screen.findByRole("option", { name: L.alertsOnly }));
    await waitFor(() => expect(lastScheduleParams(get)).toMatchObject({ alertsOnly: true }));
    expect(screen.getByRole("button", { name: `Xoá ${L.alertsFilter}` })).toBeInTheDocument();
  });

  it("cột Dòng thiếu nhiều SKU: dấu phẩy nằm ngoài khối không bẻ dòng (để xuống dòng được, không đè cột bên)", async () => {
    setupData({
      shortBatches: [
        shortBatch({
          lines: [
            { orderLineId: "ol-1", sku: "LY-GIAY-0318800259-02", cartons: 6 },
            { orderLineId: "ol-2", sku: "LY-NHUA-0318800259-03", cartons: 4 },
          ],
        }),
      ],
    });
    const sku = await screen.findByText("LY-GIAY-0318800259-02 × 6");
    expect(sku).toHaveClass("whitespace-nowrap");
    expect(sku.parentElement?.textContent).toBe(
      "LY-GIAY-0318800259-02 × 6, LY-NHUA-0318800259-03 × 4",
    );
    expect(sku.textContent).not.toContain(",");
  });

  it("'Chỉ dòng có cảnh báo' nằm trong Bộ lọc (không còn công tắc rời) → tick gửi alertsOnly, có chip để bỏ", async () => {
    const user = userEvent.setup();
    const { get } = setup();
    await screen.findByText("SO-2026-0050");
    expect(screen.queryByRole("switch")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Bộ lọc" }));
    await user.click(await screen.findByRole("option", { name: L.alertsOnly }));
    await waitFor(() => expect(lastScheduleParams(get)).toMatchObject({ alertsOnly: true }));
    await user.keyboard("{Escape}");
    // Bỏ lọc → tham số trùng lần tải đầu nên React Query dùng cache, không gọi lại — kiểm chip biến mất
    await user.click(screen.getByRole("button", { name: `Xoá ${L.alertsFilter}` }));
    expect(screen.queryByRole("button", { name: `Xoá ${L.alertsFilter}` })).toBeNull();
  });

  describe("ẩn hiện cột (tab Đơn sản xuất đang mở)", () => {
    it("tắt Kho nhận → cột biến mất, chip Cột hiển thị 9/10, X trả lại", async () => {
      const user = userEvent.setup();
      setup(PRODUCTION_ACTORS.coordinator, ORDERS_TAB);
      await screen.findByText("PRD-20261120-0001");
      const orders = await panel();
      const warehouseHeader = () =>
        within(orders).queryByRole("columnheader", { name: new RegExp(`^${L.column.warehouse}`) });
      expect(warehouseHeader()).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
      await user.click(screen.getByRole("option", { name: L.column.warehouse }));
      expect(warehouseHeader()).not.toBeInTheDocument();
      expect(screen.getByText(L.summaryColumns)).toHaveTextContent(`${L.summaryColumns}9/10`);
      await user.keyboard("{Escape}");
      await user.click(screen.getByRole("button", { name: `Xoá ${L.summaryColumns}` }));
      expect(warehouseHeader()).toBeInTheDocument();
    });

    it("tab Cần lập không có công cụ ẩn hiện cột", async () => {
      setup();
      await screen.findByText("SO-2026-0050");
      expect(screen.queryByRole("button", { name: "Chọn cột hiển thị" })).not.toBeInTheDocument();
      expect(screen.queryByText(new RegExp(`^${L.summaryColumns}`))).not.toBeInTheDocument();
    });

    it("cột đã lưu: bỏ key lạ, luôn giữ cột mã Đơn sản xuất", async () => {
      window.localStorage.setItem(
        STORAGE_KEYS.adminProductionScheduleConfig,
        JSON.stringify({ visibleColumns: ["status", "bogus"] }),
      );
      setup(PRODUCTION_ACTORS.coordinator, ORDERS_TAB);
      const orders = await panel();
      await waitFor(() =>
        expect(
          within(orders)
            .getAllByRole("columnheader")
            .map((th) => th.textContent),
        ).toEqual([L.column.code, L.column.status, PRODUCTION_LABELS.order.actions]),
      );
    });
  });

  it("Điều phối sản xuất có mục Xem và lập ở đợt còn thiếu", async () => {
    setup(PRODUCTION_ACTORS.coordinator);
    await screen.findByText("SO-2026-0050");
    // Menu "⋯" của đợt còn thiếu có mục lập lệnh sản xuất
    const trigger = within(await panel()).getByRole("button", {
      name: /^Thao tác — SO-2026-0050/,
    });
    const menu = await openRowMenu(userEvent.setup(), trigger.closest("tr") as HTMLElement);
    expect(within(menu).getByRole("button", { name: D.openDetail })).toBeEnabled();
  });

  it("Sales Manager mở được chi tiết đợt nhưng không có ô chọn đơn vị / nút Lập", async () => {
    const user = userEvent.setup();
    setup(PRODUCTION_ACTORS.salesManager, "?tab=batches");
    await screen.findByText("SO-2026-0050");
    await clickRowAction(user, D.openDetail, await panel());
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("region", { name: LINES_REGION })).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: D.submit })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("combobox", { name: new RegExp(D.producer) })).toBeNull();
  });

  it('chưa có dữ liệu, không lọc → empty "chưa có" ở cả hai tab, không có nút Bỏ bộ lọc', async () => {
    const user = userEvent.setup();
    setupData({ productionOrders: [], shortBatches: [] }, ORDERS_TAB);
    expect(await screen.findByText(L.ordersEmptyTitle)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.clearFilters })).not.toBeInTheDocument();
    await user.click(tab(L.tabs.batches));
    expect(await screen.findByText(L.batchesEmptyTitle)).toBeInTheDocument();
  });

  it("lọc không ra kết quả → empty khác, Bỏ bộ lọc gọi lại lịch không tham số lọc", async () => {
    const user = userEvent.setup();
    const { get } = setupData({ productionOrders: [], shortBatches: [] }, "?alertsOnly=true");
    const button = await screen.findByRole("button", { name: L.clearFilters });
    expect(screen.queryByText(L.ordersEmptyTitle)).not.toBeInTheDocument();
    await user.click(button);
    await waitFor(() => expect(lastScheduleParams(get)).toMatchObject({ alertsOnly: undefined }));
  });

  describe("mở từ đơn bán (?drawOrder=) — hộp Lập mở sẵn (S11-5)", () => {
    it("đúng một đợt còn thiếu của đơn đó → hộp 'Lập Đơn sản xuất' mở thẳng, không phải bấm 'Lập' ở dòng", async () => {
      setup(PRODUCTION_ACTORS.coordinator, "?tab=batches&drawOrder=so-2");
      const dialog = await screen.findByRole("dialog");
      expect(
        within(dialog).getByRole("heading", { name: D.panelTitle("SO-2026-0050", 2) }),
      ).toBeInTheDocument();
    });

    it("kèm ?drawBatch= → chọn đúng đợt; đợt không có → để danh sách, không mở hộp", async () => {
      setupData(
        {
          shortBatches: [
            shortBatch({ seq: 1, deliveryBatchId: "b-1" }),
            shortBatch({ seq: 2, deliveryBatchId: "b-2" }),
          ],
        },
        "?tab=batches&drawOrder=so-2&drawBatch=2",
      );
      const dialog = await screen.findByRole("dialog");
      expect(
        within(dialog).getByRole("heading", { name: D.panelTitle("SO-2026-0050", 2) }),
      ).toBeInTheDocument();
    });

    it("nhiều đợt cùng đơn mà không chỉ rõ đợt → không đoán, hiện danh sách", async () => {
      setupData(
        {
          shortBatches: [
            shortBatch({ seq: 1, deliveryBatchId: "b-1" }),
            shortBatch({ seq: 2, deliveryBatchId: "b-2" }),
          ],
        },
        "?tab=batches&drawOrder=so-2",
      );
      expect((await screen.findAllByText("SO-2026-0050")).length).toBeGreaterThan(0);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("không có quyền lập → không mở hộp", async () => {
      setup(PRODUCTION_ACTORS.salesManager, "?tab=batches&drawOrder=so-2");
      await screen.findByText("SO-2026-0050");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  describe("hộp Lập Đơn sản xuất — đơn vị sản xuất (S11-4)", () => {
    const producer = (index: number) => ({
      ...producerDto,
      id: `00000000-0000-4000-8000-0000000000${String(index).padStart(2, "0")}`,
      code: `XUONG-${index}`,
      name: `Xưởng In Số ${index}`,
    });

    async function openDrawUp(producers: unknown[]) {
      const user = userEvent.setup();
      mockProductionApi(PRODUCTION_ACTORS.coordinator, {
        get: {
          "/production-schedule": () => schedule(),
          "/producers": () => bePage(producers),
        },
      });
      renderProductionScreen(<ProductionSchedule />, "u-test", "?tab=batches");
      await screen.findByText("SO-2026-0050");
      // Thao tác của dòng nằm trong menu "⋯" (backoffice-erp-ui A6)
      await clickRowAction(user, D.openDetail, await panel());
      return { user, dialog: await screen.findByRole("dialog") };
    }

    it("chỉ một đơn vị đang dùng → chọn sẵn, nút Lập mở ngay", async () => {
      const { dialog } = await openDrawUp([producerDto]);
      await waitFor(() =>
        expect(
          within(dialog).getByRole("combobox", { name: new RegExp(D.producer) }),
        ).toHaveTextContent("In Minh Phát"),
      );
      expect(within(dialog).getByRole("button", { name: D.submit })).toBeEnabled();
    });

    it("nhiều đơn vị (≤ 10) → Select không chọn sẵn", async () => {
      const { dialog } = await openDrawUp([producer(1), producer(2)]);
      expect(
        within(dialog).getByRole("combobox", { name: new RegExp(D.producer) }),
      ).toHaveTextContent(PRODUCTION_LABELS.edit.producerPlaceholder);
      expect(within(dialog).getByRole("button", { name: D.submit })).toBeDisabled();
    });

    it("hơn 10 đơn vị → ô gõ để tìm theo mã hoặc tên", async () => {
      const { user, dialog } = await openDrawUp(
        Array.from({ length: 12 }, (_, i) => producer(i + 1)),
      );
      const box = within(dialog).getByRole("combobox", { name: new RegExp(D.producer) });
      await user.click(box);
      await user.type(box, "số 11");
      expect(await screen.findByRole("option", { name: /Xưởng In Số 11/ })).toBeInTheDocument();
      expect(screen.queryByRole("option", { name: /Xưởng In Số 3\b/ })).toBeNull();
    });
  });

  describe("panel đợt kiểu ERP — thanh đáy, khoá có lý do, hàng đợi", () => {
    const BATCH_A = shortBatch();
    const BATCH_B = shortBatch({
      salesOrderId: "so-3",
      orderNumber: "SO-2026-0060",
      deliveryBatchId: "batch-10",
      seq: 1,
      windowStart: "2026-12-08",
      windowEnd: "2026-12-12",
    });

    function setupQueue(
      batches = [BATCH_A, BATCH_B],
      extra: Record<string, () => unknown> = {},
      create: () => unknown = () => productionOrder({ id: "po-new", code: "PRD-NEW-01" }),
    ) {
      const user = userEvent.setup();
      const spies = mockProductionApi(PRODUCTION_ACTORS.coordinator, {
        get: {
          "/production-schedule": () => schedule({ shortBatches: batches }),
          "/producers": () => bePage([producerDto]),
          ...extra,
        },
        post: { "/production-orders": create },
      });
      renderProductionScreen(<ProductionSchedule />, "u-test", "?tab=batches");
      return { user, ...spies };
    }

    async function openFirst(user: ReturnType<typeof userEvent.setup>) {
      await screen.findByText("SO-2026-0050");
      await clickRowAction(user, D.openDetail, await panel());
      return screen.findByRole("dialog");
    }

    it("thanh đáy: xem trước đơn nháp (dòng, thùng, kho nhận, ngày cần hàng) + nút Lập", async () => {
      const { user } = setupQueue([BATCH_A]);
      const dialog = await openFirst(user);
      expect(
        within(dialog).getByText(/1 dòng · 6 thùng · Kho nhận HCM · Cần hàng 01\/12\/2026/),
      ).toBeInTheDocument();
      expect(within(dialog).getByRole("button", { name: D.submit })).toBeEnabled();
    });

    it("đơn bán chưa chọn kho xuất → lý do trên dòng, không có thao tác Lập", async () => {
      const { post } = setupQueue([
        shortBatch({ shippingWarehouseId: undefined, shippingWarehouseCode: undefined }),
      ]);
      expect(await screen.findByText("Chờ Điều phối chọn kho xuất.")).toBeVisible();
      expect(screen.queryByRole("button", { name: /Thao tác — SO/ })).not.toBeInTheDocument();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(post).not.toHaveBeenCalled();
    });

    it("đơn vị không in được cách in của dòng (409 PRODUCER_PRINT_METHOD_NOT_DECLARED) → liệt kê từng dòng + cách in", async () => {
      const { user } = setupQueue([BATCH_A], {}, () => {
        throw new ApiError(
          409,
          "PRODUCER_PRINT_METHOD_NOT_DECLARED",
          "x",
          undefined,
          undefined,
          undefined,
          undefined,
          {
            sku: "LY-GIAY-DEMO-12OZ-XANH",
            printMethod: "SCREEN",
            producer: "Nhà in Minh Phát",
            lines: [
              { sku: "LY-GIAY-DEMO-12OZ-XANH", printMethod: "SCREEN" },
              { sku: "TUI-KRAFT-01", printMethod: "FLEXO" },
            ],
          },
        );
      });
      const dialog = await openFirst(user);
      await user.click(within(dialog).getByRole("button", { name: D.submit }));
      expect(
        await within(dialog).findByText(
          /Nhà in Minh Phát chưa khai cách in của: LY-GIAY-DEMO-12OZ-XANH \(SCREEN\), TUI-KRAFT-01 \(FLEXO\)/,
        ),
      ).toBeInTheDocument();
    });

    it("chuyển đợt trong panel: 1/2 → Đợt sau → đợt kế tiếp; đầu hàng đợi không có Đợt trước", async () => {
      const { user } = setupQueue();
      const dialog = await openFirst(user);
      expect(within(dialog).getByText("1/2")).toBeInTheDocument();
      expect(within(dialog).getByRole("button", { name: D.prevBatch })).toBeDisabled();
      await user.click(within(dialog).getByRole("button", { name: D.nextBatch }));
      expect(
        await screen.findByRole("heading", { name: D.panelTitle("SO-2026-0060", 1) }),
      ).toBeInTheDocument();
      expect(screen.getByText("2/2")).toBeInTheDocument();
    });

    it("lập xong → tự sang đợt kế tiếp, báo đơn nháp vừa lập kèm link mở", async () => {
      const { user, post } = setupQueue();
      const dialog = await openFirst(user);
      await user.click(within(dialog).getByRole("button", { name: D.submit }));
      await waitFor(() => expect(post).toHaveBeenCalled());
      expect(
        await screen.findByRole("heading", { name: D.panelTitle("SO-2026-0060", 1) }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(new RegExp(D.drawnNotice("PRD-NEW-01").slice(0, 25))),
      ).toBeInTheDocument();
      expect(screen.getByRole("link", { name: D.drawnOpen })).toHaveAttribute(
        "href",
        "/admin/production-orders/po-new",
      );
    });

    it("đọc được đơn bán → tên khách lấy từ đơn (không cần quyền đọc danh mục khách)", async () => {
      const user = userEvent.setup();
      mockProductionApi([...PRODUCTION_ACTORS.coordinator, ORDER_PERMISSIONS.read], {
        get: {
          "/production-schedule": () => schedule({ shortBatches: [BATCH_A] }),
          "/producers": () => bePage([producerDto]),
          "/orders/so-2": () => ({ customerName: "Công ty TNHH Tào Phớ Mát", lines: [] }),
        },
      });
      renderProductionScreen(<ProductionSchedule />, "u-test", "?tab=batches");
      const dialog = await openFirst(user);
      expect(await within(dialog).findByText("Công ty TNHH Tào Phớ Mát")).toBeInTheDocument();
    });
  });

  describe("panel chi tiết đợt — đủ thông tin trước khi lập", () => {
    const SO_BATCHES = "/orders/so-2/delivery-batches";

    function setupPanel(
      routes: Record<string, () => unknown> = {},
      permissions: readonly PermissionCode[] = PRODUCTION_ACTORS.coordinator,
    ) {
      const user = userEvent.setup();
      const spies = mockProductionApi(permissions, {
        get: {
          "/production-schedule": () => schedule(),
          "/producers": () => bePage([producerDto]),
          ...routes,
        },
        post: { "/production-orders": () => productionOrder({ id: "po-new" }) },
      });
      renderProductionScreen(<ProductionSchedule />, "u-test", "?tab=batches");
      return { user, ...spies };
    }

    async function openPanel(user: ReturnType<typeof userEvent.setup>) {
      await screen.findByText("SO-2026-0050");
      await clickRowAction(user, D.openDetail, await panel());
      return screen.findByRole("dialog");
    }

    it("hiện cần / đã giữ / đang sản xuất / còn thiếu từ lịch giao và đơn sản xuất đã lập", async () => {
      const { user } = setupPanel({
        [SO_BATCHES]: () => ({
          orderId: "so-2",
          batches: [
            {
              batchId: "batch-9",
              seq: 2,
              windowStart: "2026-12-03",
              windowEnd: "2026-12-06",
              lines: [{ orderLineId: "ol-9", sku: "CUS-BAG-009", cartons: 10, heldCartons: 1 }],
            },
          ],
        }),
        "/production-orders": () =>
          bePage([productionOrder({ code: "PRD-EXIST-01", deliveryBatchId: "batch-9" })]),
      });
      const dialog = await openPanel(user);
      const lines = await within(dialog).findByRole("region", { name: LINES_REGION });
      await within(lines).findByRole("columnheader", { name: D.lineHeld });
      const row = within(lines).getByRole("row", { name: /CUS-BAG-009/ });
      // cần 10, đã giữ 1, còn thiếu 6 → đang sản xuất 3
      expect(
        within(row)
          .getAllByRole("cell")
          .map((cell) => cell.textContent),
      ).toEqual(["CUS-BAG-009", "10", "1", "3", "6"]);
      expect(await within(dialog).findByText("PRD-EXIST-01")).toBeInTheDocument();
    });

    it("đọc được đơn bán → cột Ảnh hiện ảnh nhỏ (previewUrl BE ký sẵn) và cột Thiết kế hiện tên", async () => {
      const { user } = setupPanel(
        {
          // Dạng dữ liệu thật: dòng có tên + ảnh ký sẵn, không có designSnapshotId
          "/orders/so-2": () => ({
            lines: [
              {
                lineId: "ol-9",
                designName: "Túi giấy logo ACME",
                previewUrl: "https://files.example.com/preview.png",
              },
            ],
          }),
        },
        [...PRODUCTION_ACTORS.coordinator, ORDER_PERMISSIONS.read],
      );
      const dialog = await openPanel(user);
      const lines = within(dialog).getByRole("region", { name: LINES_REGION });
      expect(await within(lines).findByText("Túi giấy logo ACME")).toBeInTheDocument();
      // Ảnh là cột riêng, hiện thẳng trong dòng (không phải nút mở)
      expect(
        within(lines).getByRole("columnheader", { name: PRODUCTION_LABELS.detail.lineImage }),
      ).toBeInTheDocument();
      expect(
        within(lines).getByRole("img", { name: "Thiết kế: Túi giấy logo ACME" }),
      ).toHaveAttribute("src", "https://files.example.com/preview.png");
      expect(within(lines).queryByText(PRODUCTION_LABELS.detail.designNone)).toBeNull();
    });

    it("không có quyền đọc đơn bán → không gọi /orders/{id}, không có cột Thiết kế", async () => {
      const { user, get } = setupPanel();
      const dialog = await openPanel(user);
      const lines = within(dialog).getByRole("region", { name: LINES_REGION });
      expect(
        within(lines).queryByRole("columnheader", { name: PRODUCTION_LABELS.detail.lineDesign }),
      ).toBeNull();
      expect(get.mock.calls.some(([url]) => url === "/orders/so-2")).toBe(false);
    });

    it("không đọc được lịch giao → báo, vẫn hiện số còn thiếu và vẫn lập được với body không đổi", async () => {
      const denied = () => {
        throw new ApiError(403, "FORBIDDEN", "x");
      };
      const { user, post } = setupPanel({ [SO_BATCHES]: denied, "/production-orders": denied });
      const dialog = await openPanel(user);
      expect(await within(dialog).findByText(D.coverageUnavailable)).toBeInTheDocument();
      const lines = within(dialog).getByRole("region", { name: LINES_REGION });
      expect(within(lines).getAllByRole("columnheader")).toHaveLength(2);
      expect(await within(dialog).findByText(D.existingUnavailable)).toBeInTheDocument();
      const submit = within(dialog).getByRole("button", { name: D.submit });
      await waitFor(() => expect(submit).toBeEnabled());
      await user.click(submit);
      await waitFor(() =>
        expect(post).toHaveBeenCalledWith("/production-orders", {
          salesOrderId: "so-2",
          deliveryBatchSeq: 2,
          producerId: PRODUCER_ID,
        }),
      );
    });
  });
});

describe("ProductionSchedule — đơn vị sản xuất chỉ cho người có production-dispatch:READ (HOP-DONG-API-1 §E7, §C-G G-2)", () => {
  it("Sale: không có cột / nút lọc đơn vị sản xuất; producerId trên URL không được gửi lên BE (BE trả 403)", async () => {
    // BE G-2 bỏ producerId / producerCode / producerName khỏi dòng với người gọi này
    const { get } = mockProductionApi(PRODUCTION_ACTORS.sales, {
      get: {
        "/production-schedule": () =>
          schedule({
            productionOrders: [
              scheduledOrder({ producerId: null, producerCode: null, producerName: null }),
            ],
          }),
      },
    });
    renderProductionScreen(
      <ProductionSchedule />,
      "u-test",
      `${ORDERS_TAB}&producerId=${PRODUCER_ID}`,
    );
    const table = await panel();
    expect(await within(table).findByText("PRD-20261120-0001")).toBeInTheDocument();
    expect(
      within(table).queryByRole("columnheader", { name: new RegExp(L.column.producer) }),
    ).not.toBeInTheDocument();
    expect(
      within(table).queryByRole("button", { name: `Lọc ${L.column.producer}` }),
    ).not.toBeInTheDocument();
    expect(lastScheduleParams(get)).not.toHaveProperty("producerId", PRODUCER_ID);
    // Không tra danh mục đơn vị (Sale mất sales-producers:READ)
    expect(get.mock.calls.some(([url]) => url === "/producers")).toBe(false);
  });

  it.each([
    ["Sales Manager", PRODUCTION_ACTORS.salesManager],
    ["Điều phối sản xuất", PRODUCTION_ACTORS.coordinator],
  ])("%s: có cột đơn vị sản xuất", async (_role, actor) => {
    setup(actor, ORDERS_TAB);
    const table = await panel();
    expect(
      await within(table).findByRole("columnheader", { name: new RegExp(L.column.producer) }),
    ).toBeInTheDocument();
    expect(within(table).getByText("In Minh Phát")).toBeInTheDocument();
  });
});

describe("Panel chi tiết đợt (develop #348) — đơn vị sản xuất theo §E7 / §C-G G-2", () => {
  async function openBatchPanel(permissions: readonly PermissionCode[]) {
    const user = userEvent.setup();
    const spies = mockProductionApi(permissions, {
      get: {
        "/production-schedule": () => schedule(),
        "/producers": () => bePage([producerDto]),
        // BE G-2: không có production-dispatch:READ → không có tên đơn vị trên dòng
        "/production-orders": () =>
          bePage([
            productionOrder({
              code: "PRD-EXIST-01",
              producerId: null,
              producerCode: null,
              producerName: null,
            }),
          ]),
      },
    });
    renderProductionScreen(<ProductionSchedule />, "u-test", "?tab=batches");
    await screen.findByText("SO-2026-0050");
    await clickRowAction(user, D.openDetail, await panel());
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText("PRD-EXIST-01");
    return { dialog, ...spies };
  }

  it("Sale: bảng Đơn sản xuất đã lập không có cột đơn vị, không lập được và không gọi danh bạ đơn vị", async () => {
    const { dialog, get } = await openBatchPanel(PRODUCTION_ACTORS.sales);
    const existing = within(dialog).getByRole("region", { name: D.existingTitle });
    expect(
      within(existing).queryByRole("columnheader", {
        name: PRODUCTION_LABELS.order.column.producer,
      }),
    ).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: D.submit })).not.toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === "/producers")).toBe(false);
  });

  it("người lập được nhưng không đọc được danh bạ đơn vị: không gọi /producers (BE trả 403)", async () => {
    const actor = PRODUCTION_ACTORS.coordinator.filter(
      (code) => !code.startsWith("sales-producers:"),
    );
    const { dialog, get } = await openBatchPanel(actor);
    expect(within(dialog).getByRole("button", { name: D.submit })).toBeDisabled();
    expect(get.mock.calls.some(([url]) => url === "/producers")).toBe(false);
  });

  it("Điều phối sản xuất: có cột đơn vị trong bảng Đơn sản xuất đã lập", async () => {
    const { dialog } = await openBatchPanel(PRODUCTION_ACTORS.coordinator);
    const existing = within(dialog).getByRole("region", { name: D.existingTitle });
    expect(
      within(existing).getByRole("columnheader", { name: PRODUCTION_LABELS.order.column.producer }),
    ).toBeInTheDocument();
  });
});

describe("Live round 2: only drawable batches have actions and enter the tab count", () => {
  it.each([
    "INVENTORY",
    "CREDIT",
    "CUSTOMER_REQUEST",
    "DELIVERY_FAILED",
    "PAYMENT_VOID",
    "NEW_REASON",
  ])("held %s and warehouse missing: reason without draw-up action", async (holdReason) => {
    setupData(
      {
        shortBatches: [
          shortBatch(),
          shortBatch({
            deliveryBatchId: "held",
            salesOrderId: "held-order",
            orderNumber: "SO-HELD",
            holdReason,
          }),
          shortBatch({
            deliveryBatchId: "waiting",
            orderNumber: "SO-WAIT",
            shippingWarehouseId: null,
          }),
        ],
      },
      "?tab=batches&drawOrder=held-order&drawBatch=2",
    );
    const held = await screen.findByRole("row", { name: /SO-HELD/ });
    expect(held).toHaveTextContent(
      holdReason === "DELIVERY_FAILED"
        ? "Chờ Sale quyết định hồ sơ giao thất bại"
        : "Đơn đang tạm giữ",
    );
    expect(within(held).getByRole("link", { name: "SO-HELD" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.orders.detail("held-order"),
    );
    expect(within(held).queryByRole("button")).not.toBeInTheDocument();
    const waiting = screen.getByRole("row", { name: /SO-WAIT/ });
    expect(waiting).toHaveTextContent("Chờ Điều phối chọn kho xuất");
    expect(within(waiting).queryByRole("button")).not.toBeInTheDocument();
    expect(tab(L.tabs.batches)).toHaveTextContent("1");
    const drawable = screen.getByRole("region", { name: "Lập được (1)" });
    const blocked = screen.getByRole("region", { name: "Chưa lập được (2)" });
    expect(within(drawable).getAllByRole("row")).toHaveLength(2);
    expect(within(blocked).getAllByRole("row")).toHaveLength(3);
    expect(within(drawable).queryByText("SO-HELD")).not.toBeInTheDocument();
    expect(within(blocked).getByText("SO-WAIT")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
