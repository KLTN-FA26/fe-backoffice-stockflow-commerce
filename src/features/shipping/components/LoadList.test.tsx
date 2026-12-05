import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ROUTES,
  FULFILLMENT_WAYBILL_IMPORT_PERMISSIONS,
  ORDER_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
  SHIPPING_ERROR_MESSAGES,
  UI_LABELS,
} from "@/constants";
import { ApiError } from "@/lib/api/error";

import { ftlRow } from "../__fixtures__/ftl-load";
import { LOAD_ID } from "../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  bePage,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { LoadList } from "./LoadList";

import type { TestActor } from "../__fixtures__/render";
import type { LoadRow } from "../types";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockClear();
  sessionStorage.clear();
});

const L = UI_LABELS.shipping;
const ROW: LoadRow = {
  loadId: LOAD_ID,
  code: LOAD_ID,
  warehouseId: "wh-hcm",
  status: "LOADING",
  vehiclePlate: "51C-628.14",
  driverName: "Lê Văn Xế",
  shipmentCount: 2,
  packageCount: 1,
  expectedPackageCount: 6,
  waybillNo: "SFC-HAN-261021-001-1",
  version: 4,
  orders: [],
};

function renderList(actor: TestActor, search = "", rows: LoadRow[] = [ROW]) {
  const spies = mockShippingApi(actor, {
    get: { "/fulfillment/loads": () => bePage(rows) },
  });
  renderShippingScreen(<LoadList />, search);
  return spies;
}

describe("LoadList — chuyến xe", () => {
  it("hiện chuyến với xe + tài xế, mã vận đơn, số lô, kiện đã lên xe; lọc gửi đúng tham số BE (một trạng thái)", async () => {
    // `carrier` cũ trên URL bị bỏ qua
    const { get } = renderList(
      ACTORS.warehouseStaff,
      "?status=LOADING&warehouse=wh-hcm&carrier=car-ghn&q=51C",
    );
    expect(await screen.findByRole("link", { name: LOAD_ID })).toHaveAttribute(
      "href",
      `/admin/loads/${LOAD_ID}`,
    );
    // Không còn hãng ở dòng chuyến; mã vận đơn do hệ thống cấp hiện ở cột riêng
    expect(screen.queryByText("Giao Hàng Nhanh")).not.toBeInTheDocument();
    expect(screen.getByText("SFC-HAN-261021-001-1")).toBeInTheDocument();
    expect(screen.getByText("51C-628.14")).toBeInTheDocument();
    expect(screen.getByText("Lê Văn Xế")).toBeInTheDocument();
    await waitFor(() => {
      const params = get.mock.calls.find(([url]) => url === "/fulfillment/loads")?.[1]?.params;
      expect(params).toMatchObject({
        status: "LOADING",
        warehouseId: "wh-hcm",
        search: "51C",
      });
      expect(params).not.toHaveProperty("carrierId");
    });
  });

  it("không còn bộ lọc / cột hình thức và không có nút mở chuyến: không gửi `mode` cho BE", async () => {
    const { get } = renderList(ACTORS.warehouseManager);
    await screen.findByRole("link", { name: LOAD_ID });
    // Còn các bộ lọc trạng thái, kho; không có bộ lọc hình thức, không có bộ lọc / cột hãng (NC-3)
    for (const name of [L.shipments.statusFilter, L.shipments.warehouseFilter]) {
      expect(screen.getByRole("combobox", { name })).toBeInTheDocument();
    }
    expect(screen.queryByRole("combobox", { name: /Hãng/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: /Hãng/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /Hình thức/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: /Hình thức/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mở chuyến" })).not.toBeInTheDocument();
    const params = get.mock.calls.find(([url]) => url === "/fulfillment/loads")?.[1]?.params;
    expect(params).not.toHaveProperty("mode");
    expect(params).not.toHaveProperty("carrierId");
  });

  it("mở chuyến bằng nút xem ở cuối dòng → sang chi tiết chuyến", async () => {
    const user = userEvent.setup();
    renderList(ACTORS.warehouseStaff);
    // Nút "⋯" cuối dòng mở menu, mục "Xem chi tiết" sang chi tiết chuyến
    await user.click(await screen.findByRole("button", { name: `${L.loads.openRow} ${LOAD_ID}` }));
    await user.click(await screen.findByRole("button", { name: "Xem chi tiết" }));
    expect(push).toHaveBeenCalledWith(ADMIN_ROUTES.loads.detail(LOAD_ID));
  });

  it("danh sách rỗng: 'chưa có chuyến' khác 'lọc không ra kết quả'", async () => {
    renderList(ACTORS.warehouseStaff, "", []);
    expect(await screen.findByText(L.loads.empty.noDataTitle)).toBeInTheDocument();
  });
});

describe("LoadList — tìm kiếm", () => {
  it("ô tìm kiếm nói rõ tìm theo mã chuyến, biển số, mã vận đơn và mã kế hoạch; gửi `search` cho BE", async () => {
    const { get } = renderList(ACTORS.warehouseStaff, "?q=LP-2026");
    const box = await screen.findByPlaceholderText(/mã kế hoạch/);
    expect(box).toHaveAttribute("placeholder", L.loads.searchPlaceholder);
    expect(L.loads.searchPlaceholder).toBe(
      "Mã chuyến, biển số, mã vận đơn, mã kế hoạch hoặc mã đơn",
    );
    expect(L.loads.searchScope).toMatch(/mã vận đơn/);
    expect(L.loads.searchScope).toMatch(/mã kế hoạch/);
    expect(L.loads.searchScope).toMatch(/mã đơn/);
    await waitFor(() => {
      const params = get.mock.calls.find(([url]) => url === "/fulfillment/loads")?.[1]?.params;
      expect(params).toMatchObject({ search: "LP-2026" });
    });
  });
});

describe("LoadList — tìm theo mã vận đơn sai số kiểm tra (NC-2)", () => {
  it("BE 400 WAYBILL_CHECK_DIGIT_INVALID → câu tiếng Việt đúng lý do (không phải 'Không tìm thấy'), ô tìm kiếm vẫn sửa được", async () => {
    mockShippingApi(ACTORS.warehouseStaff, {
      get: {
        "/fulfillment/loads": () => {
          throw new ApiError(400, "WAYBILL_CHECK_DIGIT_INVALID", "en");
        },
      },
    });
    renderShippingScreen(<LoadList />, "?q=SFC-HAN-261204-007-0");
    expect(
      await screen.findByText(SHIPPING_ERROR_MESSAGES.WAYBILL_CHECK_DIGIT_INVALID),
    ).toBeInTheDocument();
    expect(screen.getByText(L.waybillCheckDigitTitle)).toBeInTheDocument();
    expect(screen.queryByText(L.notFoundTitle)).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText(L.loads.searchPlaceholder)).toHaveValue(
      "SFC-HAN-261204-007-0",
    );
  });
});

describe("LoadList — chuyến của kế hoạch xếp xe (BE PR #162)", () => {
  const FTL = ftlRow({ loadId: "LD-F001", code: "LD-F001", status: "VEHICLE_BOOKED" });
  const PLANNED = ftlRow({
    loadId: "LD-F002",
    code: "LD-F002",
    status: "PLANNED",
    vehicleSeq: 2,
  });

  it("mỗi dòng hiện mã kế hoạch (liên kết) + số xe, trạng thái Đã lập kế hoạch / Đã đặt xe", async () => {
    renderList(ACTORS.warehouseStaff, "", [FTL, PLANNED]);
    await screen.findByRole("link", { name: "LD-F001" });
    const planLinks = screen.getAllByRole("link", { name: "LP-2026-0001" });
    expect(planLinks).toHaveLength(2);
    expect(planLinks[0]).toHaveAttribute("href", "/admin/load-plans/lp-1");
    expect(screen.getByText(`${L.ftl.vehicleSeq} 1`)).toBeInTheDocument();
    expect(screen.getByText(`${L.ftl.vehicleSeq} 2`)).toBeInTheDocument();
    expect(screen.getByText("Đã đặt xe")).toBeInTheDocument();
    expect(screen.getByText("Đã lập kế hoạch")).toBeInTheDocument();
  });

  it("server phân trang: sang trang sau gửi page=1 và giữ bộ lọc đang chọn", async () => {
    const user = userEvent.setup();
    const { get } = mockShippingApi(ACTORS.warehouseStaff, {
      get: {
        "/fulfillment/loads": (params) => {
          const page = (params as { page?: number }).page ?? 0;
          return {
            ...bePage([page === 0 ? FTL : PLANNED], page),
            totalElements: 2,
            totalPages: 2,
            hasNext: page === 0,
          };
        },
      },
    });
    renderShippingScreen(<LoadList />, "?status=VEHICLE_BOOKED");
    await screen.findByRole("link", { name: "LD-F001" });
    await user.click(screen.getByRole("button", { name: "Sau" }));
    expect(await screen.findByRole("link", { name: "LD-F002" })).toBeInTheDocument();
    const second = get.mock.calls
      .filter(([url]) => url === "/fulfillment/loads")
      .map(([, c]) => c?.params as { page?: number; status?: string })
      .find((p) => p.page === 1);
    expect(second?.status).toBe("VEHICLE_BOOKED");
  });

  it("BE không có chuyến nào khi đang lọc → 'không có kết quả', khác 'chưa có chuyến'", async () => {
    renderList(ACTORS.warehouseStaff, "?status=LOADING", []);
    expect(await screen.findByText(UI_LABELS.emptyList.noResultsTitle)).toBeInTheDocument();
    expect(screen.queryByText(L.loads.empty.noDataTitle)).not.toBeInTheDocument();
  });

  it("bộ lọc trạng thái có Đã lập kế hoạch và Đã đặt xe; gửi đúng một trạng thái cho BE", async () => {
    const user = userEvent.setup();
    const { get } = renderList(ACTORS.warehouseStaff, "", [FTL]);
    await screen.findByRole("link", { name: "LD-F001" });
    await user.click(screen.getByRole("combobox", { name: L.shipments.statusFilter }));
    expect(await screen.findByRole("option", { name: "Đã lập kế hoạch" })).toBeInTheDocument();
    await user.click(await screen.findByRole("option", { name: "Đã đặt xe" }));
    await waitFor(() => {
      const calls = get.mock.calls.filter(([url]) => url === "/fulfillment/loads");
      expect(calls.at(-1)?.[1]?.params).toMatchObject({ status: "VEHICLE_BOOKED" });
    });
  });
});

describe("LoadList — cột Số kiện (KIEN-COT)", () => {
  it("cột 'Số kiện' đọc expectedPackageCount (kiện theo kế hoạch), không phải kiện đã quét: chuyến chưa bàn giao vẫn hiện số thật", async () => {
    renderList(ACTORS.warehouseStaff, "", [
      { ...ROW, packageCount: 0, expectedPackageCount: 6 },
      ftlRow({ loadId: "LD-F001", code: "LD-F001", packageCount: 0, expectedPackageCount: 3 }),
    ]);
    await screen.findByRole("link", { name: "LD-F001" });
    const table = screen.getByRole("table");
    const headers = within(table).getAllByRole("columnheader");
    const index = headers.findIndex((h) => h.textContent === L.loads.packagesColumn);
    expect(index).toBeGreaterThanOrEqual(0);
    expect(headers.some((h) => /Kiện đã lên xe/.test(h.textContent ?? ""))).toBe(false);
    const rows = within(table).getAllByRole("row");
    const cell = (code: string) =>
      within(
        rows.find((r) => within(r).queryByRole("link", { name: code })) as HTMLElement,
      ).getAllByRole("cell")[index];
    expect(cell(LOAD_ID)).toHaveTextContent("6");
    expect(cell("LD-F001")).toHaveTextContent("3");
  });
});

describe("LoadList — cột Mã vận đơn (BR-23)", () => {
  it("có cột Mã vận đơn: chuyến đã có mã hiện mã, chuyến chưa có mã để trống", async () => {
    renderList(ACTORS.warehouseStaff, "", [
      ROW,
      ftlRow({ loadId: "LD-F001", code: "LD-F001", waybillNo: undefined }),
    ]);
    await screen.findByRole("link", { name: "LD-F001" });
    const table = screen.getByRole("table");
    const headers = within(table).getAllByRole("columnheader");
    const index = headers.findIndex((h) => h.textContent === L.loads.waybillColumn);
    expect(index).toBeGreaterThanOrEqual(0);
    const rows = within(table).getAllByRole("row");
    const withCode = rows.find((r) => within(r).queryByRole("link", { name: LOAD_ID }));
    const without = rows.find((r) => within(r).queryByRole("link", { name: "LD-F001" }));
    expect(within(withCode as HTMLElement).getByText("SFC-HAN-261021-001-1")).toBeInTheDocument();
    expect(
      within(without as HTMLElement).queryByText("SFC-HAN-261021-001-1"),
    ).not.toBeInTheDocument();
    expect(within(without as HTMLElement).getAllByRole("cell")[index]).toHaveTextContent(/^\s*$|—/);
  });
});

describe("LoadList — nhập mã vận đơn từ file (gate theo quyền)", () => {
  it.each([
    ["nhân viên kho", ACTORS.warehouseStaff],
    ["quản lý kho", ACTORS.warehouseManager],
  ])(
    "%s (fulfillment-waybill-imports:CREATE) thấy liên kết dẫn tới trang nhập",
    async (_n, actor) => {
      renderList(actor);
      await screen.findByRole("link", { name: LOAD_ID });
      expect(screen.getByRole("link", { name: L.loads.importWaybills })).toHaveAttribute(
        "href",
        ADMIN_ROUTES.loads.waybillImport,
      );
    },
  );

  it.each([
    ["điều phối đơn", ACTORS.orderCoordinator],
    ["chỉ xem", ACTORS.viewOnly],
  ])("%s không có quyền CREATE → không có liên kết", async (_n, actor) => {
    renderList(actor);
    await screen.findByRole("link", { name: LOAD_ID });
    expect(screen.queryByRole("link", { name: L.loads.importWaybills })).not.toBeInTheDocument();
  });

  it("chỉ có READ của nhập mã vận đơn (không CREATE) → không có liên kết", async () => {
    renderList({
      permissions: [
        SHIPMENT_PERMISSIONS.viewPage,
        SHIPMENT_PERMISSIONS.read,
        FULFILLMENT_WAYBILL_IMPORT_PERMISSIONS.read,
      ],
    });
    await screen.findByRole("link", { name: LOAD_ID });
    expect(screen.queryByRole("link", { name: L.loads.importWaybills })).not.toBeInTheDocument();
  });

  it("chỉ có viewPage + CREATE (không đọc được danh sách) → vẫn có liên kết, không có bộ lọc", async () => {
    renderList({
      permissions: [SHIPMENT_PERMISSIONS.viewPage, FULFILLMENT_WAYBILL_IMPORT_PERMISSIONS.create],
    });
    expect(await screen.findByRole("link", { name: L.loads.importWaybills })).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(L.loads.searchPlaceholder)).not.toBeInTheDocument();
  });

  it("không có quyền xem trang → không thấy danh sách lẫn liên kết", async () => {
    renderList(ACTORS.noAccess);
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: L.loads.importWaybills })).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole("link", { name: LOAD_ID })).not.toBeInTheDocument();
  });
});

describe("LoadList — cột Đơn hàng (LOAD-ORDER-0303)", () => {
  const withOrderAccess = (actor: TestActor): TestActor => ({
    permissions: [...actor.permissions, ORDER_PERMISSIONS.viewPage, ORDER_PERMISSIONS.read],
  });
  const order = (n: number) => ({ orderId: `ord-${n}`, orderNumber: `SO-${n}` });
  const WITH_ORDERS = { ...ROW, orders: [order(1), order(2)] };

  it("hiện số đơn của chuyến thành liên kết sang chi tiết đơn khi người xem mở được màn đơn", async () => {
    renderList(withOrderAccess(ACTORS.warehouseStaff), "", [WITH_ORDERS]);
    expect(await screen.findByRole("columnheader", { name: L.loads.ordersColumn })).toBeVisible();
    expect(await screen.findByRole("link", { name: "SO-1" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.orders.detail("ord-1"),
    );
    expect(screen.getByRole("link", { name: "SO-2" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.orders.detail("ord-2"),
    );
  });

  it("không đủ quyền mở đơn (thiếu sales-orders:READ) → chỉ là chữ, không liên kết", async () => {
    const onlyViewPage: TestActor = {
      permissions: [...ACTORS.warehouseStaff.permissions, ORDER_PERMISSIONS.viewPage],
    };
    renderList(onlyViewPage, "", [WITH_ORDERS]);
    expect(await screen.findByText("SO-1")).toBeInTheDocument();
    expect(screen.getByText("SO-2")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "SO-1" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "SO-2" })).not.toBeInTheDocument();
  });

  it("nhiều đơn: hiện 2 đơn đầu + '+n', đủ danh sách còn lại ở title", async () => {
    renderList(ACTORS.warehouseStaff, "", [{ ...ROW, orders: [1, 2, 3, 4, 5].map(order) }]);
    expect(await screen.findByText("SO-1")).toBeInTheDocument();
    expect(screen.getByText("SO-2")).toBeInTheDocument();
    expect(screen.queryByText("SO-3")).not.toBeInTheDocument();
    expect(screen.getByText("+3")).toHaveAttribute(
      "title",
      L.loads.ordersMoreTitle("SO-3, SO-4, SO-5"),
    );
  });

  it("BE cũ chưa trả `orders` hoặc chuyến không có đơn → ô trống '—', vẫn hiện chuyến", async () => {
    const { orders: _omitted, ...legacy } = ROW;
    renderList(ACTORS.warehouseStaff, "", [legacy as unknown as LoadRow]);
    expect(await screen.findByRole("link", { name: LOAD_ID })).toBeInTheDocument();
    expect(screen.queryByText(/^SO-/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^\+\d+$/)).not.toBeInTheDocument();
  });

  it("vẫn giữ cột Kế hoạch (liên kết sang kế hoạch xếp xe)", async () => {
    renderList(ACTORS.warehouseStaff, "", [ftlRow({ orders: [order(1)] })]);
    expect(await screen.findByRole("link", { name: "LP-2026-0001" })).toHaveAttribute(
      "href",
      "/admin/load-plans/lp-1",
    );
    expect(screen.getByRole("columnheader", { name: L.ftl.planColumn })).toBeVisible();
  });

  it("WF04: ?highlight=<id> (nút của toast chốt kế hoạch) làm nổi đúng chuyến vừa tạo", async () => {
    renderList(ACTORS.warehouseStaff, "?highlight=LD-NEW", [
      ROW,
      { ...ROW, loadId: "LD-NEW", code: "LD-NEW", version: 0 },
    ]);
    const flagged = (await screen.findByRole("link", { name: "LD-NEW" })).closest(
      "tr",
    ) as HTMLElement;
    await waitFor(() => expect(flagged).toHaveAttribute("data-row-highlight", "on"));
    const other = screen.getByRole("link", { name: LOAD_ID }).closest("tr") as HTMLElement;
    expect(other).not.toHaveAttribute("data-row-highlight");
  });

  it("WF04: giữ đúng thứ tự BE (chuyến vừa đổi trước) — không đưa chuyến đang xử lý lên đầu", async () => {
    renderList(ACTORS.warehouseStaff, "", [
      { ...ROW, loadId: "LD-PLANNED", code: "LD-PLANNED", status: "PLANNED" },
      { ...ROW, loadId: "LD-LOADING", code: "LD-LOADING", status: "LOADING" },
      { ...ROW, loadId: "LD-DONE", code: "LD-DONE", status: "DISPATCHED" },
    ]);
    await screen.findByRole("link", { name: "LD-PLANNED" });
    const codes = screen
      .getAllByRole("row")
      .slice(1)
      .map((tr) => within(tr).getAllByRole("cell")[0]?.textContent);
    expect(codes).toEqual(["LD-PLANNED", "LD-LOADING", "LD-DONE"]);
  });
});
