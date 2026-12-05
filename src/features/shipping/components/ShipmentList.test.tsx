import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";

import { shipmentRow } from "../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  bePage,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { ShipmentList } from "./ShipmentList";

import type { TestActor } from "../__fixtures__/render";
import type { ShipmentRow } from "../types";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockClear();
  sessionStorage.clear();
});

const L = UI_LABELS.shipping;
const ROWS: ShipmentRow[] = [
  shipmentRow({ shipmentId: "s1", code: "SO-1-S1", orderNumber: "SO-1" }),
  shipmentRow({
    shipmentId: "s2",
    code: "SO-2-S1",
    orderNumber: "SO-2",
  }),
  shipmentRow({ shipmentId: "s3", code: "SO-3-S1", orderNumber: "SO-3", warehouseId: "wh-hn" }),
];

function renderList(actor: TestActor, search = "", rows: ShipmentRow[] = ROWS) {
  const spies = mockShippingApi(actor, {
    get: { "/fulfillment/shipments": () => bePage(rows) },
  });
  renderShippingScreen(<ShipmentList />, search);
  return spies;
}

describe("ShipmentList — lô giao chờ xuất", () => {
  it("mở ở Tất cả (không gửi status); lọc theo kho / mã gửi đúng tham số BE (không còn carrierId)", async () => {
    const { get } = renderList(ACTORS.warehouseStaff, "?warehouse=wh-hcm&carrier=car-ghn&q=SO-1");
    await screen.findByText("SO-1-S1");
    await waitFor(() => {
      const params = get.mock.calls.find(([url]) => url === "/fulfillment/shipments")?.[1]?.params;
      expect(params).not.toHaveProperty("status", expect.anything());
      expect(params).toMatchObject({
        warehouseId: "wh-hcm",
        search: "SO-1",
        page: 0,
      });
      expect(params).not.toHaveProperty("carrierId");
    });
  });

  it("trạng thái 'Tất cả' không gửi status; cột hiện chuyến, trạng thái tiếng Việt, không có cột hãng", async () => {
    const { get } = renderList(ACTORS.warehouseStaff, "?status=ALL");
    await screen.findByText("SO-1-S1");
    const params = get.mock.calls.find(([url]) => url === "/fulfillment/shipments")?.[1]
      ?.params as Record<string, unknown>;
    expect(params.status).toBeUndefined();
    expect(screen.getAllByText("Sẵn sàng xuất").length).toBeGreaterThan(0);
  });

  it("bảng chỉ đọc: không có ô chọn trong dòng, không có chọn lô / mở chuyến, không có cột hãng, không gọi PUT", async () => {
    const { put } = renderList(ACTORS.warehouseManager);
    await screen.findByText("SO-1-S1");
    const table = screen.getByRole("table");
    expect(within(table).queryByRole("combobox")).not.toBeInTheDocument();
    expect(within(table).queryByRole("checkbox")).not.toBeInTheDocument();
    expect(within(table).queryByRole("columnheader", { name: /Hãng/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Giao Hàng Nhanh/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Mở chuyến/ })).not.toBeInTheDocument();
    expect(put).not.toHaveBeenCalled();
  });

  it("không có cột / chữ thu hộ (COD): lô dù BE gửi thêm trường cũ cũng không hiện", async () => {
    renderList(ACTORS.warehouseStaff);
    await screen.findByText("SO-1-S1");
    expect(screen.queryByText(/thu hộ|COD/i)).not.toBeInTheDocument();
  });

  it.each([
    ["nhân viên kho", ACTORS.warehouseStaff],
    ["quản lý kho", ACTORS.warehouseManager],
    ["điều phối đơn", ACTORS.orderCoordinator],
    ["chỉ xem", ACTORS.viewOnly],
  ])(
    "%s (có quyền đọc) thấy cùng một bảng chỉ đọc; bấm nút xem dòng → sang chi tiết lô",
    async (_n, actor) => {
      const user = userEvent.setup();
      renderList(actor);
      expect(await screen.findByRole("link", { name: "SO-1-S1" })).toHaveAttribute(
        "href",
        "/admin/shipments/s1",
      );
      // Nút "⋯" cuối dòng mở menu, mục "Xem chi tiết" sang chi tiết lô
      await user.click(screen.getByRole("button", { name: `${L.shipments.title} SO-1-S1` }));
      await user.click(await screen.findByRole("button", { name: "Xem chi tiết" }));
      expect(push).toHaveBeenCalledWith("/admin/shipments/s1");
    },
  );

  it("mục 22: một nút 'Bộ lọc' hai cột (kho, trạng thái), không còn ba ô chọn rời và không có cột / lọc hãng", async () => {
    const user = userEvent.setup();
    const { get } = renderList(ACTORS.warehouseStaff);
    await screen.findByText("SO-1-S1");
    // Chỉ còn ô "Dòng mỗi trang" của bảng; không có ô chọn Trạng thái / Kho / Hãng
    expect(screen.queryByRole("combobox", { name: /Trạng thái|Kho|Hãng/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bộ lọc" }));
    for (const title of [L.shipments.warehouseFilter, "Trạng thái"]) {
      expect(await screen.findByRole("region", { name: title })).toBeInTheDocument();
    }
    expect(screen.queryByRole("region", { name: /Hãng/ })).not.toBeInTheDocument();
    const warehouseColumn = within(
      screen.getByRole("region", { name: L.shipments.warehouseFilter }),
    );
    await user.click(await warehouseColumn.findByRole("option", { name: /Kho Hà Nội/ }));
    await waitFor(() => {
      const calls = get.mock.calls.filter(([url]) => url === "/fulfillment/shipments");
      expect(calls.at(-1)?.[1]?.params).toMatchObject({ warehouseId: "wh-hn" });
      expect(calls.at(-1)?.[1]?.params).not.toHaveProperty("carrierId");
    });
    // Lọc đang bật hiện thành chip có nút bỏ riêng
    expect(await screen.findByRole("button", { name: "Xoá Kho" })).toBeInTheDocument();
  });

  it("mục 22: chọn Sẵn sàng xuất hiện thành chip lọc (gửi status); bỏ chip → về Tất cả, không gửi status", async () => {
    const user = userEvent.setup();
    const { get } = renderList(ACTORS.warehouseStaff, "?status=READY_TO_DISPATCH");
    await screen.findByText("SO-1-S1");
    expect(screen.getByRole("button", { name: "Xoá Trạng thái" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Xoá Trạng thái" }));
    await waitFor(() => {
      const calls = get.mock.calls.filter(([url]) => url === "/fulfillment/shipments");
      expect(
        (calls.at(-1)?.[1]?.params as { status?: string } | undefined)?.status,
      ).toBeUndefined();
    });
  });

  it("mục 23: 'Ẩn hiện cột' — Mã lô giao khoá (không tắt được), tắt một cột thì cột đó biến mất và nhớ lại lần sau", async () => {
    const user = userEvent.setup();
    renderList(ACTORS.warehouseStaff);
    await screen.findByText("SO-1-S1");
    const table = screen.getByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Số kiện" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
    const options = await screen.findAllByRole("option");
    const code = options.find((o) => o.textContent === "Mã lô giao");
    expect(code).toHaveAttribute("aria-disabled", "true");
    // "Thao tác" không nằm trong danh sách ẩn hiện cột
    expect(options.some((o) => o.textContent === "Thao tác")).toBe(false);
    await user.click(options.find((o) => o.textContent === "Số kiện") as HTMLElement);
    await waitFor(() =>
      expect(
        within(table).queryByRole("columnheader", { name: "Số kiện" }),
      ).not.toBeInTheDocument(),
    );
    expect(within(table).getByRole("columnheader", { name: "Mã lô giao" })).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: "Thao tác" })).toBeInTheDocument();
  });

  it("mục 24: số đơn và mã chuyến là liên kết xanh như danh sách chuyến xe (cùng kiểu mã chính)", async () => {
    renderList(ACTORS.warehouseStaff, "", [
      shipmentRow({
        shipmentId: "s1",
        code: "SO-1-S1",
        orderId: "ord-1",
        orderNumber: "SO-1",
        loadId: "ld-1",
        loadCode: "LD-1",
        status: "HANDED_OVER",
      }),
    ]);
    const order = await screen.findByRole("link", { name: "SO-1" });
    const load = screen.getByRole("link", { name: "LD-1" });
    for (const link of [order, load]) expect(link).toHaveClass("text-accent-text");
    expect(order).toHaveAttribute("href", "/admin/orders/ord-1");
    expect(load).toHaveAttribute("href", "/admin/loads/ld-1");
  });

  it("mục 26: thiếu số đơn / mã chuyến thì '—', không hiện UUID", async () => {
    const uuid = "0f8fad5b-d9cb-469f-a165-70867728950e";
    renderList(ACTORS.warehouseStaff, "", [
      shipmentRow({
        shipmentId: "s1",
        code: "SO-1-S1",
        orderId: uuid,
        orderNumber: undefined,
        loadId: "9b2e6f0a-3c1d-4a5b-8e7f-1234567890ab",
        loadCode: undefined,
      }),
    ]);
    await screen.findByText("SO-1-S1");
    expect(document.body.textContent).not.toContain(uuid);
    expect(document.body.textContent).not.toContain("9b2e6f0a");
    expect(screen.queryByRole("link", { name: /^SO-1$|^LD-/ })).not.toBeInTheDocument();
  });

  it("danh sách rỗng: 'chưa có lô' khác 'lọc không ra kết quả'", async () => {
    renderList(ACTORS.warehouseStaff, "", []);
    expect(await screen.findByText(L.shipments.empty.noDataTitle)).toBeInTheDocument();
  });

  it("danh sách rỗng khi đang lọc → 'không có kết quả', không phải 'chưa có lô'", async () => {
    renderList(ACTORS.warehouseStaff, "?q=KHONG-CO", []);
    expect(await screen.findByText(UI_LABELS.emptyList.noResultsTitle)).toBeInTheDocument();
    expect(screen.queryByText(L.shipments.empty.noDataTitle)).not.toBeInTheDocument();
  });

  it("không có quyền đọc → màn từ chối, không gọi API danh sách", async () => {
    const { get } = renderList(ACTORS.noAccess);
    expect(await screen.findByText(L.forbiddenDescription)).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === "/fulfillment/shipments")).toBe(false);
  });

  it("WF04: ?highlight=<id> (nút của toast bàn giao) làm nổi đúng lô trong danh sách", async () => {
    renderList(ACTORS.warehouseStaff, "?highlight=s2");
    const flagged = (await screen.findByText("SO-2-S1")).closest("tr") as HTMLElement;
    await waitFor(() => expect(flagged).toHaveAttribute("data-row-highlight", "on"));
    const other = screen.getByText("SO-1-S1").closest("tr") as HTMLElement;
    expect(other).not.toHaveAttribute("data-row-highlight");
  });
});
