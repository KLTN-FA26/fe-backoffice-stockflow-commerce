import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DELIVERY_RECORD_DIALOG_LABELS, ORDER_PERMISSIONS, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { visibleActions } from "../__fixtures__/header-actions";
import { apiShipment } from "../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { ShipmentScreen } from "./ShipmentScreen";

import type { TestActor } from "../__fixtures__/render";
import type { Shipment, ShipmentRow } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const PATH = "/fulfillment/shipments/shp-1";
const L = UI_LABELS.shipping.shipment;
const R = DELIVERY_RECORD_DIALOG_LABELS;

const shipment = (patch: Partial<ShipmentRow> = {}): Shipment => apiShipment(patch);

function renderShipment(
  actor: TestActor,
  data: Shipment,
  outcome?: (body: Record<string, unknown>) => unknown,
) {
  const spies = mockShippingApi(actor, {
    get: { [PATH]: () => data },
    post: {
      [`${PATH}/delivery-outcome`]: (_p, body) => (outcome ?? (() => data))(body as never),
    },
  });
  renderShippingScreen(<ShipmentScreen id="shp-1" />);
  return spies;
}

describe("ShipmentScreen — chi tiết lô giao", () => {
  it("hiện đơn (liên kết), kho, thùng, lịch sử với người ghi nhận; không mã vận đơn", async () => {
    renderShipment(
      ACTORS.warehouseStaff,
      shipment({
        status: "HANDED_OVER",
        loadId: "L1",
        loadCode: "LOAD-1",
        handedOverAt: "2026-10-21T03:00:00Z",
      }),
    );
    expect(await screen.findByRole("heading", { name: "SO-1-S1" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "SO-1" })).toHaveAttribute(
      "href",
      "/admin/orders/ord-1",
    );
    expect(screen.getByRole("link", { name: "LOAD-1" })).toHaveAttribute("href", "/admin/loads/L1");
    expect(screen.getByText("PKG-SO-1-1")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: L.historyRow(1) }));
    expect(await screen.findByText(/Packer/)).toBeInTheDocument();
    expect(screen.queryByText(/mã vận đơn: /i)).not.toBeInTheDocument();
  });

  it.each([
    ["nhân viên kho", ACTORS.warehouseStaff],
    ["quản lý kho", ACTORS.warehouseManager],
    ["điều phối đơn", ACTORS.orderCoordinator],
  ])(
    "%s: không có hãng ở chi tiết lô (NC-3), không có ô chọn hãng, không gọi PUT",
    async (_n, actor) => {
      const { put } = renderShipment(actor, shipment({ loadId: "L1", loadCode: "LOAD-1" }));
      await screen.findByRole("heading", { name: "SO-1-S1" });
      expect(screen.queryByText(/Hãng/i)).not.toBeInTheDocument();
      expect(screen.queryByRole("combobox", { name: /hãng/i })).not.toBeInTheDocument();
      expect(put).not.toHaveBeenCalled();
    },
  );

  it("lô chưa có xe: không có liên kết chuyến", async () => {
    renderShipment(ACTORS.warehouseStaff, shipment());
    await screen.findByRole("heading", { name: "SO-1-S1" });
    expect(screen.queryByRole("link", { name: /LOAD-/ })).not.toBeInTheDocument();
  });

  it("thùng chỉ hiện mã + trạng thái + cân nặng: không còn nhãn 'Cần in lại nhãn' hay chữ thu hộ", async () => {
    renderShipment(ACTORS.warehouseStaff, shipment());
    await screen.findByText("PKG-SO-1-1");
    expect(screen.queryByText(/in lại nhãn/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/thu hộ|COD/i)).not.toBeInTheDocument();
  });
});

describe("ShipmentScreen — nhập thay kết quả giao (hợp đồng P5, GT-16): action-gating", () => {
  it.each([
    ["điều phối", ACTORS.orderCoordinator],
    ["quản lý kho đủ UPDATE + APPROVE", ACTORS.warehouseManagerFull],
  ])("%s với lô đã bàn giao: nút chính 'Nhập thay kết quả giao'", async (_name, actor) => {
    renderShipment(actor, shipment({ status: "HANDED_OVER" }));
    const actions = await visibleActions(userEvent.setup());
    expect(actions[0]).toBe(R.action);
  });

  it.each(["DELIVERED", "DELIVERED_WITH_EXCEPTIONS", "DELIVERY_FAILED"] as const)(
    "lô %s: không nhập thay nữa, nói lô đã có kết quả cuối",
    async (status) => {
      renderShipment(ACTORS.orderCoordinator, shipment({ status }));
      expect(await screen.findByText(L.noActions.terminal)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: R.action })).not.toBeInTheDocument();
    },
  );

  it("chỉ delivery-outcomes:UPDATE → không nút, nói cần quyền phê duyệt", async () => {
    renderShipment(ACTORS.warehouseManager, shipment({ status: "HANDED_OVER" }));
    expect(await screen.findByText(L.noActions.needsApproval)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: R.action })).not.toBeInTheDocument();
  });

  it.each([
    ["nhân viên kho", ACTORS.warehouseStaff],
    ["chỉ xem", ACTORS.viewOnly],
  ])("%s → không nút, kèm lý do", async (_name, actor) => {
    renderShipment(actor, shipment({ status: "HANDED_OVER" }));
    expect(await screen.findByText(L.noActions.viewOnly)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: R.action })).not.toBeInTheDocument();
  });

  it("không có quyền xem trang → không gọi API chi tiết lô", async () => {
    const { get } = renderShipment(ACTORS.noAccess, shipment({ status: "HANDED_OVER" }));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: R.action })).not.toBeInTheDocument(),
    );
    expect(get.mock.calls.some(([url]) => url === PATH)).toBe(false);
  });

  it("lô chưa bàn giao: không có hộp giải thích, không nút nhập thay", async () => {
    renderShipment(ACTORS.orderCoordinator, shipment());
    await screen.findByRole("heading", { name: /^SO-1-S1$/ });
    expect(screen.queryByText(/chưa bàn giao/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: R.action })).not.toBeInTheDocument();
  });

  it("không tồn tại → màn không tìm thấy", async () => {
    mockShippingApi(ACTORS.orderCoordinator, {
      get: {
        [PATH]: () => {
          throw new ApiError(404, "SHIPMENT_NOT_FOUND", "en");
        },
      },
    });
    renderShippingScreen(<ShipmentScreen id="shp-1" />);
    expect(await screen.findByText(UI_LABELS.shipping.notFoundTitle)).toBeInTheDocument();
  });
});

describe("ShipmentScreen — object page (UI audit WF04, C2)", () => {
  const delivered = () =>
    shipment({
      status: "DELIVERED",
      loadId: "L1",
      loadCode: "LD-1",
      handedOverAt: "2026-10-21T03:00:00Z",
      outcomeAt: "2026-10-22T03:00:00Z",
    });

  it("mục 28: đầu trang chuẩn (mã lô + trạng thái), vòng đời Sẵn sàng xuất → Đã bàn giao → Đã giao, đủ 8 ô thông tin", async () => {
    renderShipment(ACTORS.warehouseStaff, shipment({ status: "HANDED_OVER" }));
    await screen.findByRole("heading", { name: "SO-1-S1" });
    const steps = within(screen.getByRole("list", { name: L.lifecycle })).getAllByRole("listitem");
    expect(steps.map((step) => step.textContent)).toEqual([
      "Sẵn sàng xuất",
      "Đã bàn giao",
      "Đã giao",
    ]);
    expect(steps[1]).toHaveAttribute("aria-current", "step");
    const frame = screen.getByRole("region", { name: L.profile });
    const labels = within(frame)
      .getAllByRole("term")
      .map((term) => term.textContent);
    expect(labels).toEqual([
      L.code,
      L.order,
      UI_LABELS.shipping.field.warehouse,
      L.onLoad,
      L.readyAt,
      L.handedOverAt,
      L.outcomeAt,
    ]);
  });

  it("mục 28: lô giao thất bại — bước cuối là kết quả, lý do nằm ở chân khung", async () => {
    renderShipment(
      ACTORS.warehouseStaff,
      shipment({ status: "DELIVERY_FAILED", failureReason: "REFUSED" }),
    );
    await screen.findByRole("heading", { name: "SO-1-S1" });
    const steps = within(screen.getByRole("list", { name: L.lifecycle })).getAllByRole("listitem");
    expect(steps.at(-1)).toHaveTextContent("Giao thất bại");
    expect(screen.getByText(`${L.failureReason}:`)).toBeInTheDocument();
  });

  it("mục 29 + 31: nút chính 'Nhập thay kết quả giao ▾' (trong ▾: Xem PDF biên bản, Tải PDF biên bản); 'Về đơn' là nút phụ", async () => {
    renderShipment(
      {
        permissions: [
          ...ACTORS.orderCoordinator.permissions,
          ORDER_PERMISSIONS.viewPage,
          ORDER_PERMISSIONS.read,
        ],
      },
      shipment({ status: "HANDED_OVER" }),
    );
    const user = userEvent.setup();
    const actions = await visibleActions(user);
    expect(actions).toEqual([R.action, L.deliveryNote.button, L.deliveryNote.download]);
    // Xem = "Xem PDF biên bản" (tab mới), tải = "Tải PDF biên bản"; khác chữ với hộp tải biên bản đã ký lên
    expect(L.deliveryNote.button).not.toBe(L.deliveryNote.download);
    const back = screen.getByRole("link", { name: /Về đơn/ });
    expect(back).toHaveAttribute("href", "/admin/orders/ord-1");
    expect(back).not.toHaveClass("bg-brand");
  });

  it("mục 32: ô Kho giao tra tên kho ('HCM · Kho TP.HCM'), không còn '—'", async () => {
    renderShipment(ACTORS.warehouseStaff, shipment({ status: "HANDED_OVER" }));
    expect(await screen.findByText("HCM · Kho TP.HCM")).toBeInTheDocument();
  });

  it("mục 33–35: bảng thùng đặt thẳng (không viền ngoài), không cột 'Trạng thái thùng', lịch sử là dòng 'Lịch sử (n)' đóng mặc định", async () => {
    const user = userEvent.setup();
    renderShipment(ACTORS.warehouseStaff, delivered());
    await screen.findByText("PKG-SO-1-1");
    const table = screen.getByRole("table");
    expect(within(table).queryByRole("columnheader", { name: "Trạng thái thùng" })).toBeNull();
    expect(within(table).getByRole("columnheader", { name: L.parcelCode })).toBeInTheDocument();
    // Mục của bảng không phải thẻ có khung (DetailSection bare)
    const section = screen.getByRole("region", { name: `${L.packages} (2)` });
    expect(section.className).not.toContain("border");
    // Lịch sử gọn, đóng mặc định
    const row = screen.getByRole("button", { name: L.historyRow(1) });
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(/Packer/)).not.toBeInTheDocument();
    await user.click(row);
    expect(await screen.findByText(/Packer/)).toBeInTheDocument();
  });

  it("mục 35: lô chưa có bước nào vẫn có dòng 'Lịch sử (0)', mở ra thấy câu trống", async () => {
    const user = userEvent.setup();
    renderShipment(ACTORS.warehouseStaff, { ...delivered(), timeline: [] });
    await user.click(await screen.findByRole("button", { name: L.historyRow(0) }));
    expect(await screen.findByText(L.timelineEmpty)).toBeInTheDocument();
  });

  it("mục 27: lô chưa bàn giao không còn hộp xanh 'kết quả giao chỉ ghi nhận…'", async () => {
    renderShipment(ACTORS.warehouseStaff, shipment());
    await screen.findByRole("heading", { name: "SO-1-S1" });
    expect(screen.queryByText(/kết quả giao chỉ ghi nhận/)).not.toBeInTheDocument();
  });

  it("mục 26 (chi tiết): thiếu số đơn / mã chuyến thì '—', không hiện UUID", async () => {
    const uuid = "0f8fad5b-d9cb-469f-a165-70867728950e";
    renderShipment(
      ACTORS.warehouseStaff,
      shipment({
        orderId: uuid,
        orderNumber: undefined,
        loadId: "9b2e6f0a-3c1d",
        loadCode: undefined,
      }),
    );
    await screen.findByRole("heading", { name: "SO-1-S1" });
    expect(document.body.textContent).not.toContain(uuid);
    expect(document.body.textContent).not.toContain("9b2e6f0a");
  });
});
