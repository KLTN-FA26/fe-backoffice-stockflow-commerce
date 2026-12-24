import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, ORDER_PERMISSIONS, SHIPPING_ERROR_MESSAGES, UI_LABELS } from "@/constants";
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
  it("hiện chuyến với xe + tài xế, mã vận đơn, số lô, thùng đã lên xe; lọc gửi đúng tham số BE (một trạng thái)", async () => {
    // `carrier` cũ trên URL bị bỏ qua
    const { get } = renderList(
      ACTORS.warehouseStaff,
      "?status=LOADING&warehouse=wh-hcm&carrier=car-ghn&q=51C",
    );
    expect(await screen.findByRole("link", { name: LOAD_ID })).toHaveAttribute(
      "href",
      `/admin/loads/${LOAD_ID}`,
    );
    // Không còn hãng ở dòng chuyến; không còn cột mã vận đơn (mã chuyến là mã duy nhất — BR-24)
    expect(screen.queryByText("Giao Hàng Nhanh")).not.toBeInTheDocument();
    expect(screen.queryByText("SFC-HAN-261021-001-1")).not.toBeInTheDocument();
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
    await userEvent.click(screen.getByRole("button", { name: "Bộ lọc" }));
    for (const name of [L.shipments.statusFilter, L.shipments.warehouseFilter]) {
      expect(await screen.findByRole("region", { name })).toBeInTheDocument();
    }
    expect(screen.queryByRole("region", { name: /Hãng|Hình thức/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /Hãng/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: /Hãng/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /Hình thức/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: /Hình thức/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mở chuyến" })).not.toBeInTheDocument();
    const params = get.mock.calls.find(([url]) => url === "/fulfillment/loads")?.[1]?.params;
    expect(params).not.toHaveProperty("mode");
    expect(params).not.toHaveProperty("carrierId");
  });

  it("bấm dòng → sang chi tiết chuyến; không có cột Thao tác chỉ để xem", async () => {
    const user = userEvent.setup();
    renderList(ACTORS.warehouseStaff);
    await user.click(await screen.findByText("51C-628.14"));
    expect(screen.queryByRole("columnheader", { name: "Thao tác" })).not.toBeInTheDocument();
    expect(push).toHaveBeenCalledWith(ADMIN_ROUTES.loads.detail(LOAD_ID));
  });

  it("danh sách rỗng: 'chưa có chuyến' khác 'lọc không ra kết quả'", async () => {
    renderList(ACTORS.warehouseStaff, "", []);
    expect(await screen.findByText(L.loads.empty.noDataTitle)).toBeInTheDocument();
  });
});

describe("LoadList — tìm kiếm", () => {
  it("ô tìm kiếm nói rõ tìm theo mã chuyến, biển số và mã kế hoạch (không còn mã vận đơn); gửi `search` cho BE", async () => {
    const { get } = renderList(ACTORS.warehouseStaff, "?q=LP-2026");
    const box = await screen.findByPlaceholderText(/mã kế hoạch/);
    expect(box).toHaveAttribute("placeholder", L.loads.searchPlaceholder);
    expect(L.loads.searchPlaceholder).toBe("Tìm theo mã chuyến, biển số, mã kế hoạch hoặc mã đơn");
    expect(L.loads.searchScope).not.toMatch(/mã vận đơn/);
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
  const FTL = ftlRow({ loadId: "LD-F001", code: "LD-F001", status: "ASSIGNED" });
  const PLANNED = ftlRow({
    loadId: "LD-F002",
    code: "LD-F002",
    status: "PLANNED",
    vehicleSeq: 2,
  });

  it("mỗi dòng hiện mã kế hoạch (liên kết) + số xe, trạng thái Đã lập kế hoạch / Đã phân xe", async () => {
    renderList(ACTORS.warehouseStaff, "", [FTL, PLANNED]);
    await screen.findByRole("link", { name: "LD-F001" });
    const planLinks = screen.getAllByRole("link", { name: "LP-2026-0001" });
    expect(planLinks).toHaveLength(2);
    expect(planLinks[0]).toHaveAttribute("href", "/admin/load-plans/lp-1");
    expect(screen.getByText(`${L.ftl.vehicleSeq} 1`)).toBeInTheDocument();
    expect(screen.getByText(`${L.ftl.vehicleSeq} 2`)).toBeInTheDocument();
    expect(screen.getByText("Đã phân xe")).toBeInTheDocument();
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
    renderShippingScreen(<LoadList />, "?status=ASSIGNED");
    await screen.findByRole("link", { name: "LD-F001" });
    await user.click(screen.getByRole("button", { name: "Sau" }));
    expect(await screen.findByRole("link", { name: "LD-F002" })).toBeInTheDocument();
    const second = get.mock.calls
      .filter(([url]) => url === "/fulfillment/loads")
      .map(([, c]) => c?.params as { page?: number; status?: string })
      .find((p) => p.page === 1);
    expect(second?.status).toBe("ASSIGNED");
  });

  it("BE không có chuyến nào khi đang lọc → 'không có kết quả', khác 'chưa có chuyến'", async () => {
    renderList(ACTORS.warehouseStaff, "?status=LOADING", []);
    expect(await screen.findByText(UI_LABELS.emptyList.noResultsTitle)).toBeInTheDocument();
    expect(screen.queryByText(L.loads.empty.noDataTitle)).not.toBeInTheDocument();
  });

  it("bộ lọc trạng thái có Đã lập kế hoạch, Đã phân xe, Đã về kho — không còn Đã đặt xe / Đang xếp hàng; gửi đúng một trạng thái cho BE", async () => {
    const user = userEvent.setup();
    const { get } = renderList(ACTORS.warehouseStaff, "", [FTL]);
    await screen.findByRole("link", { name: "LD-F001" });
    await user.click(screen.getByRole("button", { name: "Bộ lọc" }));
    expect(await screen.findByRole("option", { name: "Đã lập kế hoạch" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Đã về kho" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Đã đặt xe" })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Đang xếp hàng" })).not.toBeInTheDocument();
    await user.click(await screen.findByRole("option", { name: "Đã phân xe" }));
    await waitFor(() => {
      const calls = get.mock.calls.filter(([url]) => url === "/fulfillment/loads");
      expect(calls.at(-1)?.[1]?.params).toMatchObject({ status: "ASSIGNED" });
    });
  });
});

describe("LoadList — cột Số thùng (KIEN-COT)", () => {
  it("cột 'Số thùng' đọc expectedPackageCount (thùng theo kế hoạch), không phải thùng đã quét: chuyến chưa bàn giao vẫn hiện số thật", async () => {
    renderList(ACTORS.warehouseStaff, "", [
      { ...ROW, packageCount: 0, expectedPackageCount: 6 },
      ftlRow({ loadId: "LD-F001", code: "LD-F001", packageCount: 0, expectedPackageCount: 3 }),
    ]);
    await screen.findByRole("link", { name: "LD-F001" });
    const table = screen.getByRole("table");
    const headers = within(table).getAllByRole("columnheader");
    const index = headers.findIndex((h) => h.textContent === L.loads.packagesColumn);
    expect(index).toBeGreaterThanOrEqual(0);
    expect(headers.some((h) => /Thùng đã lên xe/.test(h.textContent ?? ""))).toBe(false);
    const rows = within(table).getAllByRole("row");
    const cell = (code: string) =>
      within(
        rows.find((r) => within(r).queryByRole("link", { name: code })) as HTMLElement,
      ).getAllByRole("cell")[index];
    expect(cell(LOAD_ID)).toHaveTextContent("6");
    expect(cell("LD-F001")).toHaveTextContent("3");
  });
});

describe("LoadList — mã chuyến thay mã vận đơn (BR-24, XR-2)", () => {
  it("không còn cột Mã vận đơn; cột Mã chuyến là mã duy nhất (liên kết sang chuyến)", async () => {
    renderList(ACTORS.warehouseStaff, "", [
      ROW,
      ftlRow({ loadId: "LD-F001", code: "SFC-HAN-261211-001-7" }),
    ]);
    const link = await screen.findByRole("link", { name: "SFC-HAN-261211-001-7" });
    expect(link).toHaveAttribute("href", "/admin/loads/LD-F001");
    const headers = within(screen.getByRole("table")).getAllByRole("columnheader");
    expect(headers.some((h) => /Mã vận đơn/.test(h.textContent ?? ""))).toBe(false);
    expect(screen.queryByText("SFC-HAN-261021-001-1")).not.toBeInTheDocument();
  });

  it("không còn liên kết 'Đặt xe hàng loạt từ file', kể cả với quản lý kho", async () => {
    renderList(ACTORS.warehouseManager);
    await screen.findByRole("link", { name: LOAD_ID });
    expect(screen.queryByRole("link", { name: /hàng loạt từ file/ })).not.toBeInTheDocument();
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
