import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LOT_TRACE_PERMISSIONS } from "@/constants/permissions";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";

import { LotTraceDetail, LotTraceList } from "..";
import {
  beLot,
  beLotMovements,
  beLotTrace,
  beUntracedLot,
  LOT_ID,
  ORDER_PICKED,
  PO_ID,
  WAREHOUSE_ID,
} from "../__fixtures__/lot-trace";
import { LOT_TRACE_LABELS } from "../labels";
import { lotMovementPageSchema, lotPageSchema, lotTraceSchema } from "../schemas";
import { lotDetailHref, originText } from "../selectors";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  usePathname: () => "/admin/inventory/lots",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  nav.push.mockReset();
});

const LOTS: PermissionCode[] = [LOT_TRACE_PERMISSIONS.viewPage, LOT_TRACE_PERMISSIONS.read];
const ORDER_ID = "0b6f1d8e-1111-4222-8333-444455556666";

const trace = (overrides: Record<string, unknown> = {}) => ({
  ...beLotTrace,
  lot: { ...beLot, ...overrides },
});
const DETAIL = `/inventory/lots/${LOT_ID}`;
const params = (spy: ReturnType<typeof mockApi>["get"], url: string) =>
  spy.mock.calls
    .filter(([called]) => called === url)
    .map(([, config]) => {
      const p = (config as { params?: URLSearchParams | Record<string, string> } | undefined)
        ?.params;
      return p instanceof URLSearchParams ? Object.fromEntries(p) : (p ?? {});
    });
const omit = (value: object, key: string) =>
  Object.fromEntries(Object.entries(value).filter(([k]) => k !== key));
const cellTexts = (row: HTMLElement) =>
  within(row)
    .getAllByRole("cell")
    .map((cell) => cell.textContent);

describe("Truy xuất lô — schema khớp DTO của BE (LotTraceResponse)", () => {
  it("đọc đúng JSON BE gửi, kể cả trường bị bỏ khi null (non_null)", () => {
    const parsed = lotTraceSchema.parse(beLotTrace);
    expect(parsed.lot).toMatchObject({
      receivedQuantity: 1000,
      receivedAt: "2026-11-02T03:00:00Z",
    });
    expect(parsed.balances[1]).toMatchObject({ hiddenDuringCount: true });
    expect(parsed.balances[1]?.onHand).toBeUndefined();
    expect(parsed.holds[0]?.closedAt).toBeUndefined();
    const untraced = lotPageSchema.parse(bePage([beLot, beUntracedLot])).items[1];
    expect(untraced?.origin).toBe("UNTRACED");
    expect(untraced?.receivingWarehouseId).toBeUndefined();
    const pick = lotMovementPageSchema.parse(bePage(beLotMovements)).items[1];
    expect(pick).toMatchObject({ type: "PICK", quantity: 600 });
    expect(pick?.toLocation).toBeUndefined();
  });

  it.each([
    ["lot.receivedQuantity", () => ({ ...beLotTrace, lot: omit(beLot, "receivedQuantity") })],
    ["lot.lotId", () => ({ ...beLotTrace, lot: omit(beLot, "lotId") })],
    ["lot.sku", () => ({ ...beLotTrace, lot: omit(beLot, "sku") })],
    [
      "balances[].status",
      () => ({ ...beLotTrace, balances: [omit(beLotTrace.balances[0] ?? {}, "status")] }),
    ],
    [
      "balances[].hiddenDuringCount",
      () => ({
        ...beLotTrace,
        balances: [omit(beLotTrace.balances[0] ?? {}, "hiddenDuringCount")],
      }),
    ],
    [
      "holds[].status",
      () => ({ ...beLotTrace, holds: [omit(beLotTrace.holds[0] ?? {}, "status")] }),
    ],
    [
      "orders[].picked",
      () => ({ ...beLotTrace, orders: [omit(beLotTrace.orders[0] ?? {}, "picked")] }),
    ],
    ["holds (mảng)", () => omit(beLotTrace, "holds")],
  ])("thiếu trường bắt buộc %s → parse lỗi (không hiện '—')", (_field, body) => {
    expect(lotTraceSchema.safeParse(body()).success).toBe(false);
  });

  it.each(["type", "quantity", "occurredAt", "movementId", "referenceType"])(
    "dòng sổ thiếu %s → parse lỗi",
    (field) => {
      const row = omit(beLotMovements[0] ?? {}, field);
      expect(lotMovementPageSchema.safeParse(bePage([row])).success).toBe(false);
    },
  );

  it("tên trường đoán trước đây (firstReceivedAt, received) không còn được chấp nhận", () => {
    const renamed = {
      ...omit(omit(beLot, "receivedAt"), "receivedQuantity"),
      firstReceivedAt: beLot.receivedAt,
      received: beLot.receivedQuantity,
    };
    expect(lotPageSchema.safeParse(bePage([renamed])).success).toBe(false);
  });
});

describe("Truy xuất lô — thuần", () => {
  it("nguồn gốc: Đơn sản xuất {mã} hoặc UNTRACED → Chưa truy được nguồn gốc", () => {
    const [traced, untraced] = lotPageSchema.parse(bePage([beLot, beUntracedLot])).items;
    expect(traced && originText(traced)).toBe("Đơn sản xuất PRD-20261101-0001");
    expect(untraced && originText(untraced)).toBe("Chưa truy được nguồn gốc");
    expect(lotDetailHref("lot-1", "wh-1")).toBe("/admin/inventory/lots/lot-1?warehouseId=wh-1");
  });
});

describe("Truy xuất lô — danh sách (§E10)", () => {
  it("Sale có quyền: mở từ trang đơn → gửi orderId trên URL cùng các lọc khác, chip đơn bỏ được", async () => {
    const api = mockApi(
      "SALES_STAFF",
      { get: { "/inventory/lots": () => bePage([beLot]) } },
      { extra: LOTS },
    );
    renderScreen(
      <LotTraceList />,
      "SALES_STAFF",
      `?orderId=${ORDER_ID}&sku=LY-500&from=2026-11-01`,
    );
    const row = (await screen.findByText("LY-500", { selector: "td *" })).closest(
      "tr",
    ) as HTMLElement;
    // Mọi cột đọc đúng tên trường BE: kho nhận, ngày nhập (receivedAt), số đã nhập (receivedQuantity)
    expect(cellTexts(row)).toEqual([
      "PRD-20261101-0001",
      "LY-500",
      "Đơn sản xuất PRD-20261101-0001",
      "Kho Thủ Đức",
      "02/11/2026",
      "1.000 cái",
      "400 cái",
      "100 cái",
    ]);
    expect(params(api.get, "/inventory/lots")[0]).toEqual({
      orderId: ORDER_ID,
      sku: "LY-500",
      from: "2026-11-01",
      page: "0",
      size: "15",
    });
    // Đơn đến từ link trang đơn → chip trên thanh cấu hình, không hiện id (B17b)
    expect(screen.getByText(LOT_TRACE_LABELS.filters.orderValue)).toBeInTheDocument();
    expect(screen.queryByText(ORDER_ID)).toBeNull();
    await userEvent.click(row);
    expect(nav.push).toHaveBeenCalledWith(`/admin/inventory/lots/${LOT_ID}`);
    await userEvent.click(screen.getByRole("button", { name: "Bỏ lọc đơn" }));
    expect(screen.queryByText(LOT_TRACE_LABELS.filters.orderValue)).not.toBeInTheDocument();
  });

  it("chuẩn danh sách ERP: ô tìm = mã lô (BE lotNumber), SKU lọc trên header cột, mã lô là link, có Ẩn hiện cột", async () => {
    const api = mockApi(
      "SALES_STAFF",
      { get: { "/inventory/lots": () => bePage([beLot]) } },
      { extra: LOTS },
    );
    renderScreen(<LotTraceList />, "SALES_STAFF");
    await screen.findByText("LY-500", { selector: "td *" });
    expect(screen.queryByLabelText("SKU")).toBeNull(); // không còn hàng ô lọc riêng
    await userEvent.type(
      screen.getByPlaceholderText(LOT_TRACE_LABELS.filters.searchPlaceholder),
      "PRD-2026",
    );
    await vi.waitFor(() =>
      expect(params(api.get, "/inventory/lots").at(-1)).toMatchObject({ lotNumber: "PRD-2026" }),
    );
    const skuHeader = screen.getByRole("columnheader", { name: /^SKU/ });
    await userEvent.click(within(skuHeader).getByRole("button", { name: "Lọc SKU" }));
    await userEvent.type(
      await screen.findByPlaceholderText(LOT_TRACE_LABELS.filters.skuSearch),
      "LY-5",
    );
    await vi.waitFor(() =>
      expect(params(api.get, "/inventory/lots").at(-1)).toMatchObject({ sku: "LY-5" }),
    );
    expect(screen.getByRole("button", { name: "Chọn cột hiển thị" })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: LOT_TRACE_LABELS.openLot("PRD-20261101-0001") }),
    ).toHaveAttribute("href", `/admin/inventory/lots/${LOT_ID}`);
  });

  it("lọc theo kho không có trong danh mục → chip 'Kho đang lọc', không hiện id kho", async () => {
    mockApi("SALES_STAFF", { get: { "/inventory/lots": () => bePage([]) } }, { extra: LOTS });
    renderScreen(<LotTraceList />, "SALES_STAFF", "?warehouseId=wh-unknown-uuid-1234");
    expect(await screen.findByText(LOT_TRACE_LABELS.filters.warehouseCurrent)).toBeInTheDocument();
    expect(screen.queryByText(/wh-unkno/)).toBeNull();
  });

  it("lô UNTRACED (BE bỏ kho nhận, ngày nhập): '—' chỉ ở chỗ BE thật sự không gửi", async () => {
    mockApi(
      "SALES_STAFF",
      { get: { "/inventory/lots": () => bePage([beUntracedLot]) } },
      { extra: LOTS },
    );
    renderScreen(<LotTraceList />, "SALES_STAFF");
    const row = (await screen.findByText("OPENING-2026", { selector: "td *" })).closest(
      "tr",
    ) as HTMLElement;
    expect(cellTexts(row)).toEqual([
      "OPENING-2026",
      "LY-500",
      "Chưa truy được nguồn gốc",
      "—",
      "—",
      "0 cái",
      "24 cái",
      "0 cái",
    ]);
  });

  it("BE đổi tên một trường bắt buộc → màn báo lỗi tải, không hiện bảng toàn '—'", async () => {
    mockApi(
      "SALES_STAFF",
      {
        get: {
          "/inventory/lots": () => bePage([{ ...omit(beLot, "receivedQuantity"), received: 1000 }]),
        },
      },
      { extra: LOTS },
    );
    renderScreen(<LotTraceList />, "SALES_STAFF");
    expect(await screen.findByRole("button", { name: /Thử lại/ })).toBeInTheDocument();
    expect(screen.queryByText("LY-500", { selector: "td *" })).not.toBeInTheDocument();
  });

  it("Quản lý kho lọc theo kho: chi tiết mở kèm warehouseId", async () => {
    const api = mockApi(
      "WAREHOUSE_MANAGER",
      {
        get: {
          "/inventory/lots": () => bePage([beLot]),
          "/warehouses": () => bePage([{ id: WAREHOUSE_ID, prefix: "HCM", name: "Kho Thủ Đức" }]),
        },
      },
      { extra: LOTS },
    );
    renderScreen(<LotTraceList />, "WAREHOUSE_MANAGER", `?warehouseId=${WAREHOUSE_ID}`);
    expect(
      await screen.findByRole("link", { name: LOT_TRACE_LABELS.openLot("PRD-20261101-0001") }),
    ).toHaveAttribute("href", `/admin/inventory/lots/${LOT_ID}?warehouseId=${WAREHOUSE_ID}`);
    await userEvent.click(screen.getByText("LY-500", { selector: "td *" }));
    expect(nav.push).toHaveBeenCalledWith(
      `/admin/inventory/lots/${LOT_ID}?warehouseId=${WAREHOUSE_ID}`,
    );
    expect(params(api.get, "/inventory/lots")[0]).toMatchObject({ warehouseId: WAREHOUSE_ID });
  });

  it("Kế toán (không có quyền truy xuất lô) → bị chặn, không gọi BE", async () => {
    const api = mockApi("ACCOUNTANT", { get: { "/inventory/lots": () => bePage([beLot]) } });
    renderScreen(<LotTraceList />, "ACCOUNTANT");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(params(api.get, "/inventory/lots")).toHaveLength(0);
  });
});

describe("Truy xuất lô — chi tiết (§E10)", () => {
  it("nguồn gốc → Đơn sản xuất; tồn theo vị trí đủ cột BE; vị trí đang kiểm kê không có số; lần giữ có trạng thái", async () => {
    const api = mockApi("SALES_STAFF", { get: { [DETAIL]: () => trace() } }, { extra: LOTS });
    renderScreen(<LotTraceDetail lotId={LOT_ID} />, "SALES_STAFF", `?warehouseId=${WAREHOUSE_ID}`);
    const origin = await screen.findByRole("link", { name: "Đơn sản xuất PRD-20261101-0001" });
    expect(origin).toHaveAttribute("href", `/admin/production-orders/${PO_ID}`);

    const balances = screen.getByRole("region", { name: /Tồn theo vị trí/ });
    const shelf = within(balances).getByRole("row", { name: /HCM-A-01-01/ });
    expect(cellTexts(shelf)).toEqual(["HCM-A-01-01", "Khả dụng", "300 cái", "100 cái"]);
    const counting = within(balances).getByRole("row", { name: /HCM-B-02-03/ });
    expect(within(counting).getAllByText("Đang kiểm kê")).toHaveLength(2);

    const holds = screen.getByRole("region", { name: /Giữ hàng và phân bổ/ });
    const held = within(holds).getByRole("row", { name: /SO-20261120-0002/ });
    expect(within(held).getByText("Đang giữ")).toBeInTheDocument();
    const consumed = within(holds).getByRole("row", { name: /SO-20261110-0001/ });
    expect(within(consumed).getByText("Đã lấy hàng")).toBeInTheDocument();
    expect(within(consumed).getByText("600 cái")).toBeInTheDocument();

    const orders = screen.getByRole("region", { name: /Đơn đã lấy hàng/ });
    expect(within(orders).getByRole("columnheader", { name: "Đã trả lại kệ" })).toBeVisible();
    expect(within(orders).getByRole("link", { name: "SO-20261110-0001" })).toHaveAttribute(
      "href",
      `/admin/orders/${ORDER_PICKED}`,
    );
    expect(within(orders).getByText("50 cái")).toBeInTheDocument();
    expect(screen.queryByText(/khách đã nhận/i)).not.toBeInTheDocument();
    expect(params(api.get, DETAIL)[0]).toEqual({ warehouseId: WAREHOUSE_ID });
  });

  it("lô tồn đầu kỳ (UNTRACED) → 'Chưa truy được nguồn gốc', không có link", async () => {
    mockApi(
      "WAREHOUSE_MANAGER",
      { get: { [DETAIL]: () => ({ ...beLotTrace, lot: { ...beUntracedLot, lotId: LOT_ID } }) } },
      { extra: LOTS },
    );
    renderScreen(<LotTraceDetail lotId={LOT_ID} />, "WAREHOUSE_MANAGER");
    expect(await screen.findByText("Chưa truy được nguồn gốc")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Đơn sản xuất/ })).not.toBeInTheDocument();
  });

  it("tab Sổ biến động đọc /movements cùng kho, đúng trường BE (type, quantity, đơn, người làm), không cột LPN", async () => {
    const api = mockApi(
      "SALES_STAFF",
      {
        get: {
          [DETAIL]: () => trace(),
          [`${DETAIL}/movements`]: () => bePage(beLotMovements),
        },
      },
      { extra: LOTS },
    );
    renderScreen(
      <LotTraceDetail lotId={LOT_ID} />,
      "SALES_STAFF",
      `?tab=movements&warehouseId=${WAREHOUSE_ID}`,
    );
    const receipt = (await screen.findByText("Trần Thủ Kho")).closest("tr") as HTMLElement;
    // Loại biến động đọc tên tiếng Việt từ constants (BO1-11); mã BE mới chưa biết thì hiện nguyên mã
    expect(within(receipt).getByRole("cell", { name: "Nhập hàng" })).toBeInTheDocument();
    expect(within(receipt).getByText("1.000 cái")).toBeInTheDocument();
    expect(within(receipt).getByText("— → HCM-STAGING-01")).toBeInTheDocument();
    const pick = screen.getByRole("row", { name: /HCM-A-01-02/ });
    expect(within(pick).getByRole("link", { name: "SO-20261110-0001" })).toHaveAttribute(
      "href",
      `/admin/orders/${ORDER_PICKED}`,
    );
    expect(within(pick).getByText("Hệ thống")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "NEW_KIND" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: /LPN/ })).not.toBeInTheDocument();
    expect(params(api.get, `${DETAIL}/movements`)[0]).toEqual({
      page: "0",
      size: "15",
      warehouseId: WAREHOUSE_ID,
    });
  });

  it("404 → không tìm thấy lô, có link về danh sách", async () => {
    mockApi(
      "SALES_STAFF",
      {
        get: {
          "/inventory/lots/lot-x": () => {
            throw apiError(404, "NOT_FOUND");
          },
        },
      },
      { extra: LOTS },
    );
    renderScreen(<LotTraceDetail lotId="lot-x" />, "SALES_STAFF");
    expect(await screen.findByText("Không tìm thấy lô")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Về danh sách lô" })).toHaveAttribute(
      "href",
      "/admin/inventory/lots",
    );
  });

  it("Kế toán không có quyền → bị chặn, không gọi BE", async () => {
    const api = mockApi("ACCOUNTANT", { get: { [DETAIL]: () => trace() } });
    renderScreen(<LotTraceDetail lotId={LOT_ID} />, "ACCOUNTANT");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(params(api.get, DETAIL)).toHaveLength(0);
  });
});
