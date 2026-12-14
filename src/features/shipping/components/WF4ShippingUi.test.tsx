import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";

import {
  FTL_ID,
  blockedOrder,
  ftlLoad,
  packPrintedLoad,
  plannedLoad,
} from "../__fixtures__/ftl-load";
import { loadShipment, parcel } from "../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { LoadScreen } from "./LoadScreen";

import type { Load } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

const PATH = `/fulfillment/loads/${FTL_ID}`;
const L = UI_LABELS.shipping;
const F = L.ftl;
const ASSIGN = L.pack.nextStep.planned.button;
const A = L.assignment;

type Routes = Parameters<typeof mockShippingApi>[1];

function renderLoad(load: Load, extra: Routes = {}) {
  const spies = mockShippingApi(ACTORS.warehouseStaff, {
    ...extra,
    get: { [PATH]: () => load, ...extra?.get },
    post: { ...extra?.post },
  });
  renderShippingScreen(<LoadScreen id={FTL_ID} />);
  return spies;
}

const ready = () => screen.findByRole("heading", { name: `${L.load.title} · ${FTL_ID}` });

describe("S18-1: nút Xác nhận bàn giao nói vì sao đang khoá (R7)", () => {
  it("còn đơn chưa thu tiền: nút khoá, dưới nút có số tiền, ai xử lý và liên kết tới đơn", async () => {
    const load = packPrintedLoad({
      shipments: [loadShipment("SO-2-S1", [parcel("PKG-SO-2-1", true)])],
      handoverWarnings: [blockedOrder({ amountDue: 7_560_000 })],
    });
    renderLoad(load);
    await ready();
    const button = screen.getAllByRole("button", {
      name: L.load.actions.handover,
    })[0] as HTMLElement;
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", L.load.disabledReason.ordersBlocked);
    const lines = screen.getByText(L.load.handoverMissing.title).closest("div") as HTMLElement;
    expect(within(lines).getByRole("link", { name: "SO-2" })).toHaveAttribute(
      "href",
      "/admin/orders/ord-SO-2",
    );
    expect(lines).toHaveTextContent(/7\.560\.000/);
    expect(lines).toHaveTextContent("Kế toán lập phiếu thu");
  });

  it("hết chặn thì dòng biến mất và nút mở", async () => {
    renderLoad(
      packPrintedLoad({
        shipments: [loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", true)])],
      }),
    );
    await ready();
    expect(screen.getAllByRole("button", { name: L.load.actions.handover })[0]).toBeEnabled();
    expect(screen.queryByText(L.load.handoverMissing.title)).not.toBeInTheDocument();
  });

  it("chưa in bộ chứng từ: chuyến đã phân xe thì nút In bộ chứng từ mở, không còn dòng 'Thiếu mã vận đơn'", async () => {
    renderLoad(packPrintedLoad({ documentPack: undefined }));
    await ready();
    expect(await screen.findByRole("button", { name: L.pack.printPack })).toBeEnabled();
    expect(screen.queryByText(/Thiếu mã vận đơn/)).not.toBeInTheDocument();
  });
});

describe("Thẻ Xe & tài xế (XR-2 — thay thẻ Đặt xe)", () => {
  it("không có hãng, giá, mã vận đơn, ô gõ biển số / tài xế; trạng thái chỉ ở thẻ thông tin đầu trang", async () => {
    renderLoad(ftlLoad({ assignmentNote: "Xe chạy trước 9h" }));
    await ready();
    const card = screen.getByRole("heading", { name: A.card.title }).closest("section");
    const inside = within(card as HTMLElement);
    expect(inside.getByText("Xe chạy trước 9h")).toBeInTheDocument();
    expect(inside.getByText("51C-628.14")).toBeInTheDocument();
    for (const gone of [/Hãng/, /Giá/, /vận đơn/, /Đặt xe/])
      expect(inside.queryByText(gone)).not.toBeInTheDocument();
    expect(inside.queryByRole("textbox")).not.toBeInTheDocument();
    expect(inside.queryByText("Đã phân xe")).not.toBeInTheDocument();
  });

  it("SĐT tài xế hiện '0911 111 110', không '84911111110'", async () => {
    renderLoad(
      ftlLoad({
        driverPhone: "84911111110",
        assignedDriver: { userId: "drv-1", name: "Test Driver", phone: "84911111110" },
      }),
    );
    await ready();
    expect(screen.getAllByText("0911 111 110").length).toBeGreaterThan(0);
    expect(screen.queryByText("84911111110")).not.toBeInTheDocument();
  });
});

describe("Hộp thoại phân xe (BR-42)", () => {
  it("chỉ hai combobox (xe, tài xế) + ghi chú; không giá, không ô gõ biển số / tài xế, không hãng, không mã vận đơn", async () => {
    const user = userEvent.setup();
    const { get } = renderLoad(plannedLoad(), {
      get: { [`${PATH}/assignment-options`]: () => ({ vehicles: [], drivers: [] }) },
    });
    await user.click((await screen.findAllByRole("button", { name: ASSIGN }))[0] as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getAllByRole("combobox")).toHaveLength(2);
    expect(within(dialog).getAllByRole("textbox")).toHaveLength(1);
    for (const gone of [/Giá/, /Hãng/, /vận đơn/, /Giờ hẹn/])
      expect(within(dialog).queryByText(gone)).not.toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => String(url).includes("carrier"))).toBe(false);
    expect(within(dialog).getByRole("button", { name: A.dialog.submit })).toBeDisabled();
  });
});

describe("S18-4: hộp 'Xe đã bàn giao'", () => {
  it("một câu 'Đã bàn giao N kiện lên xe <biển số>', nút Xem biên bản và Đóng", async () => {
    const user = userEvent.setup();
    const full = packPrintedLoad({
      shipments: [
        loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", true), parcel("PKG-SO-1-2", true)]),
      ],
    });
    const done: Load = {
      ...full,
      status: "DISPATCHED",
      // Như BE sau SPEC 04/12: không quét kiện lên xe → loadedPackageCount luôn 0, expectedPackageCount là số kiện thật
      expectedPackageCount: 2,
      loadedPackageCount: 0,
      shipments: [
        loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", true), parcel("PKG-SO-1-2", true)], {
          status: "HANDED_OVER",
        }),
      ],
    };
    renderLoad(full, { post: { [`${PATH}/handover`]: () => done } });
    await user.click(
      (await screen.findAllByRole("button", { name: L.load.actions.handover }))[0] as HTMLElement,
    );
    const dialog = screen.getByRole("dialog");
    for (const box of within(dialog).getAllByRole("checkbox")) await user.click(box);
    await user.click(within(dialog).getByRole("button", { name: L.pack.confirm }));
    const result = await screen.findByRole("dialog", { name: new RegExp(F.handover.doneTitle) });
    expect(
      within(result).getByText(F.handover.doneSummary(2, "xe 51C-628.14")),
    ).toBeInTheDocument();
    // "Đã bàn giao" không lặp ba lần như trước: tiêu đề + câu tóm tắt + trạng thái lô
    expect(within(result).getByRole("link", { name: L.handover.done.manifest })).toHaveAttribute(
      "href",
      `/admin/loads/${FTL_ID}/manifest`,
    );
    expect(within(result).getByRole("button", { name: L.handover.done.close })).toBeInTheDocument();
  });
});

describe("S20-3: chữ cho người dùng", () => {
  it("một tên cho số điện thoại tài xế: 'Điện thoại tài xế', không lẫn 'SĐT'", () => {
    for (const text of [L.field.driverPhone, A.card.driverPhone]) expect(text).not.toMatch(/SĐT/);
    expect(L.field.driverPhone).toBe("Điện thoại tài xế");
  });
});
