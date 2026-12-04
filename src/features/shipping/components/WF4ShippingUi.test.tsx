import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";
import { FREIGHT_BOOKING_LABELS } from "@/constants/labels-freight";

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
const BOOK = L.pack.nextStep.planned.button;
const FB = FREIGHT_BOOKING_LABELS;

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

  it("chưa in bộ chứng từ: nút In bộ chứng từ mở; thiếu mã vận đơn thì nút khoá và dòng 'Thiếu mã vận đơn' nói rõ", async () => {
    renderLoad(packPrintedLoad({ waybillNo: undefined, documentPack: undefined }));
    await ready();
    const print = await screen.findByRole("button", { name: L.pack.printPack });
    expect(print).toBeDisabled();
    // Mã vận đơn do hệ thống cấp (NC-2): dòng thiếu chỉ là chữ, không có nút nhập
    expect(screen.getAllByText(L.pack.missing.waybill).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: L.pack.missing.waybill })).not.toBeInTheDocument();
  });
});

describe("S17-5: thẻ Đặt xe (khai báo tay, không hãng — NC-1)", () => {
  it("xe đã đặt: biển số, tài xế, giá chưa VAT, ghi chú; không có hãng, 'Đặt xe tự động', 'Chờ bên vận chuyển cập nhật' hay đơn ở bên vận chuyển; một nút chính", async () => {
    renderLoad(
      ftlLoad({
        bookingNote: "Giao trước 9h",
        vehiclePlate: "51C-628.14",
        driverName: "Lê Văn Xế",
        bookedPrice: 1_900_000,
      }),
    );
    await ready();
    const card = screen.getByRole("heading", { name: F.booking.title }).closest("section");
    const inside = within(card as HTMLElement);
    expect(screen.queryByText(/Ahamove|Hãng/i)).not.toBeInTheDocument();
    expect(inside.getByText("Giao trước 9h")).toBeInTheDocument();
    expect(inside.getByText("51C-628.14")).toBeInTheDocument();
    expect(inside.getByText("Lê Văn Xế")).toBeInTheDocument();
    expect(inside.getByText(FB.bookedPrice)).toBeInTheDocument();
    expect(inside.getByText(/1\.900\.000/)).toBeInTheDocument();
    for (const gone of [
      /Đặt xe tự động/,
      /Chờ bên vận chuyển cập nhật/,
      /Nhập khi ký bàn giao/,
      /Cách đặt xe/,
    ]) {
      expect(inside.queryByText(gone)).not.toBeInTheDocument();
    }
    // Trạng thái chuyến chỉ ở thẻ thông tin đầu trang, không lặp trong thẻ này
    expect(inside.queryByText("Đã đặt xe")).not.toBeInTheDocument();
    // Luật split-button: một nút chính "Sửa thông tin đặt xe" + "▾" (sửa tài xế, huỷ đặt xe)
    expect(inside.getByRole("button", { name: F.booking.rebook })).toBeInTheDocument();
    expect(inside.getByRole("button", { name: F.booking.moreActions })).toBeInTheDocument();
  });

  it("biển số / tài xế chưa có là '—'; chuyến đặt trước khi ghi giá: 'Chưa ghi giá'", async () => {
    renderLoad(ftlLoad({ vehiclePlate: undefined, driverName: undefined }));
    await ready();
    const card = screen.getByRole("heading", { name: F.booking.title }).closest("section");
    const inside = within(card as HTMLElement);
    expect(inside.getAllByText("—").length).toBeGreaterThanOrEqual(2);
    expect(inside.getByText(FB.unpriced)).toBeInTheDocument();
  });

  it("SĐT tài xế hiện '0911 111 110', không '84911111110'", async () => {
    renderLoad(ftlLoad({ driverName: "Test Driver", driverPhone: "84911111110" }));
    await ready();
    expect(screen.getAllByText("0911 111 110").length).toBeGreaterThan(0);
    expect(screen.queryByText("84911111110")).not.toBeInTheDocument();
  });
});

describe("S17-3 / S17-2 / S17-4: hộp thoại đặt xe", () => {
  it("không có ô chọn hãng và không gọi danh mục hãng; chỉ ra form khai báo tay: giá, biển số, tài xế, SĐT, ghi chú; không giờ hẹn, thứ tự điểm giao, bảng giá, ngân sách chuyến", async () => {
    const user = userEvent.setup();
    const { get } = renderLoad(plannedLoad());
    await user.click(await screen.findByRole("button", { name: BOOK }));
    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByRole("textbox", { name: /Giá xe đã thoả thuận/ }),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole("combobox")).not.toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => String(url).includes("carrier"))).toBe(false);
    for (const label of [
      F.bookDialog.vehiclePlate,
      F.bookDialog.driverName,
      F.bookDialog.driverPhone,
      F.bookDialog.note,
    ]) {
      expect(within(dialog).getByLabelText(label, { exact: false })).toBeInTheDocument();
    }
    for (const gone of [
      /Giờ hẹn lấy hàng/,
      /Thứ tự điểm giao/,
      /Giá tham khảo/,
      /Ngân sách chuyến/,
      /Hãng/,
    ]) {
      expect(within(dialog).queryByText(gone)).not.toBeInTheDocument();
    }
    expect(within(dialog).queryByLabelText(/Mã vận đơn/)).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: F.bookDialog.submit })).toBeDisabled();
  });

  it("đủ bốn ô bắt buộc thì Lưu mở; thiếu giá vẫn khoá (VC-11)", async () => {
    const user = userEvent.setup();
    renderLoad(plannedLoad());
    await user.click(await screen.findByRole("button", { name: BOOK }));
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByLabelText(F.bookDialog.vehiclePlate, { exact: false }),
      "51C-1",
    );
    await user.type(within(dialog).getByLabelText(F.bookDialog.driverName, { exact: false }), "An");
    await user.type(
      within(dialog).getByLabelText(F.bookDialog.driverPhone, { exact: false }),
      "0903",
    );
    expect(within(dialog).getByRole("button", { name: F.bookDialog.submit })).toBeDisabled();
    await user.type(
      within(dialog).getByRole("textbox", { name: /Giá xe đã thoả thuận/ }),
      "1900000",
    );
    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: F.bookDialog.submit })).toBeEnabled(),
    );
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
    for (const text of [L.field.driverPhone, F.bookDialog.driverPhone, F.driverDialog.driverPhone])
      expect(text).not.toMatch(/SĐT/);
    expect(L.field.driverPhone).toBe("Điện thoại tài xế");
  });
});
