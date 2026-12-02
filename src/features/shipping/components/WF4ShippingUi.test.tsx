import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";
import { FREIGHT_BOOKING_LABELS } from "@/constants/labels-freight";
import { useRejectedScansStore } from "@/features/shipping/rejected-scans-store";
import { resetScanIds } from "@/features/shipping/scan-ids";

import {
  FTL_ID,
  blockedOrder,
  ftlLoad,
  ftlRow,
  loadingFtl,
  plannedLoad,
} from "../__fixtures__/ftl-load";
import { loadShipment, parcel } from "../__fixtures__/load";
import {
  CARRIERS,
  SHIPPING_ACTORS as ACTORS,
  bePage,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { LoadScreen } from "./LoadScreen";

import type { Load } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  useRejectedScansStore.setState({ byLoad: {} });
  resetScanIds();
  sessionStorage.clear();
});

const PATH = `/fulfillment/loads/${FTL_ID}`;
const L = UI_LABELS.shipping;
const F = L.ftl;
const H = L.handover;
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
  it("Quyết định 02/12/2026 (09 BR-04): còn đơn chưa thu tiền dù đã quét đủ → nút mở, cảnh báo nêu số tiền và không chặn", async () => {
    const load = loadingFtl({
      waybillNo: "GHN-250001",
      shipments: [loadShipment("SO-2-S1", [parcel("PKG-SO-2-1", true)])],
      handoverWarnings: [blockedOrder({ amountDue: 7_560_000 })],
    });
    renderLoad(load);
    await ready();
    expect(screen.getByRole("button", { name: L.load.actions.handover })).toBeEnabled();
    expect(screen.queryByText(L.load.handoverMissing.title)).not.toBeInTheDocument();
    const warning = screen.getByText(UI_LABELS.shipping.waybill.warnings.title).closest("div")
      ?.parentElement as HTMLElement;
    expect(warning).toHaveTextContent(/7\.560\.000/);
    expect(warning).toHaveTextContent("không chặn bàn giao");
  });

  it("còn đơn đang treo dù đã quét đủ: nút khoá, dưới nút có lý do và liên kết tới đơn", async () => {
    const load = loadingFtl({
      waybillNo: "GHN-250001",
      shipments: [loadShipment("SO-2-S1", [parcel("PKG-SO-2-1", true)])],
      handoverWarnings: [blockedOrder({ reasonCode: "ORDER_INVALID_TRANSITION", amountDue: 0 })],
    });
    renderLoad(load);
    await ready();
    const button = screen.getByRole("button", { name: L.load.actions.handover });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", L.load.disabledReason.ordersBlocked);
    const lines = screen.getByText(L.load.handoverMissing.title).closest("div") as HTMLElement;
    expect(within(lines).getByRole("link", { name: "SO-2" })).toHaveAttribute(
      "href",
      "/admin/orders/ord-SO-2",
    );
    expect(lines).toHaveTextContent("Sale gỡ treo");
  });

  it("còn kiện chưa quét: nêu số kiện và mã kiện, hướng đi tiếp", async () => {
    renderLoad(
      loadingFtl({
        shipments: [
          loadShipment("SO-1-S1", [
            parcel("PKG-SO-1-1", true),
            parcel("PKG-SO-1-2", false),
            parcel("PKG-SO-1-3", false),
          ]),
        ],
      }),
    );
    await ready();
    expect(
      screen.getByText(L.load.handoverMissing.unscanned(2, "PKG-SO-1-2, PKG-SO-1-3", 0)),
    ).toBeInTheDocument();
  });

  it("hết chặn thì dòng biến mất và nút mở", async () => {
    renderLoad(
      loadingFtl({
        waybillNo: "GHN-250001",
        shipments: [loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", true)])],
      }),
    );
    await ready();
    expect(screen.getByRole("button", { name: L.load.actions.handover })).toBeEnabled();
    expect(screen.queryByText(L.load.handoverMissing.title)).not.toBeInTheDocument();
  });
});

describe("BR-18 / BR-23: lý do chưa bàn giao được không biến mất sau khi quét", () => {
  it("quét kiện cuối: phản hồi của BE không kèm handoverWarnings, nút vẫn khoá và dòng 'Còn thiếu' còn đó", async () => {
    const user = userEvent.setup();
    const unscanned = loadingFtl({
      waybillNo: "GHN-250001",
      shipments: [loadShipment("SO-2-S1", [parcel("PKG-SO-2-1", false)])],
      handoverWarnings: [blockedOrder({ reasonCode: "ORDER_INVALID_TRANSITION", amountDue: 0 })],
      version: 4,
    });
    // Phản hồi của scan / unscan / tài xế / mã vận đơn KHÔNG có handoverWarnings (chỉ GET và "bắt đầu xếp" có)
    const scanned: Load = {
      ...unscanned,
      loadedPackageCount: 1,
      handoverWarnings: undefined,
      shipments: [loadShipment("SO-2-S1", [parcel("PKG-SO-2-1", true)])],
      version: 5,
    };
    renderLoad(unscanned, { post: { [`${PATH}/scans`]: () => scanned } });
    await ready();
    expect(screen.getByRole("button", { name: L.load.actions.handover })).toBeDisabled();
    const input = screen.getByPlaceholderText(/Quét hoặc nhập mã kiện/);
    await user.type(input, "PKG-SO-2-1{Enter}");
    await waitFor(() =>
      expect(screen.getAllByRole("progressbar")[0]).toHaveAttribute("aria-valuenow", "1"),
    );
    // Đã đủ kiện, nhưng đơn vẫn đang treo (lý do chặn): nút khoá, lý do vẫn nằm dưới nút
    expect(screen.getByRole("button", { name: L.load.actions.handover })).toBeDisabled();
    const lines = screen.getByText(L.load.handoverMissing.title).closest("div") as HTMLElement;
    expect(lines).toHaveTextContent("Sale gỡ treo");
    expect(screen.queryByText(L.load.handoverMissing.unscanned(1, "PKG-SO-2-1", 0))).toBeNull();
  });

  it("chưa có mã vận đơn: dòng dưới nút nói nhập ở đâu; trong hộp thoại nút ký khoá và 'Còn thiếu' nêu mã vận đơn", async () => {
    const user = userEvent.setup();
    renderLoad(
      loadingFtl({
        waybillNo: undefined,
        shipments: [loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", true)])],
      }),
    );
    await ready();
    const lines = screen.getByText(L.load.handoverMissing.title).closest("div") as HTMLElement;
    expect(within(lines).getByText(L.load.handoverMissing.waybill)).toBeInTheDocument();
    // Nút còn mở để vào hộp thoại nhập mã vận đơn (BE sẽ từ chối nếu ký ngay)
    await user.click(screen.getByRole("button", { name: L.load.actions.handover }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("checkbox", { name: H.signerIsDriver }));
    await user.click(within(dialog).getByRole("checkbox", { name: H.signedConfirm }));
    expect(within(dialog).getByRole("button", { name: H.title })).toBeDisabled();
    expect(
      within(dialog).getByText(`${H.missing.prefix}: ${H.missing.waybill}`),
    ).toBeInTheDocument();
  });
});

describe("S17-5: thẻ Đặt xe với hãng (khai báo tay, BE #569)", () => {
  it("xe đã đặt: tên hãng (mã ở chú thích, không lặp), biển số, tài xế, giá chưa VAT; không có 'Đặt xe tự động', 'Chờ hãng cập nhật' hay đơn ở hãng; một nút chính", async () => {
    renderLoad(
      ftlLoad({
        carrierId: "car-ahm",
        carrierCode: "AHAMOVE",
        carrierName: "Ahamove",
        vehiclePlate: "51C-628.14",
        driverName: "Lê Văn Xế",
        bookedPrice: 1_900_000,
      }),
    );
    await ready();
    const card = screen.getByRole("heading", { name: F.booking.title }).closest("section");
    const inside = within(card as HTMLElement);
    // Tên hãng, không "AHAMOVE Ahamove"
    expect(screen.queryByText("AHAMOVE Ahamove")).not.toBeInTheDocument();
    expect(inside.getByText("Ahamove")).toHaveAttribute("title", "AHAMOVE");
    expect(inside.getByText("51C-628.14")).toBeInTheDocument();
    expect(inside.getByText("Lê Văn Xế")).toBeInTheDocument();
    expect(inside.getByText(FB.bookedPrice)).toBeInTheDocument();
    expect(inside.getByText(/1\.900\.000/)).toBeInTheDocument();
    for (const gone of [
      /Đặt xe tự động/,
      /Chờ hãng cập nhật/,
      /Nhập khi ký bàn giao/,
      /Cách đặt xe/,
    ]) {
      expect(inside.queryByText(gone)).not.toBeInTheDocument();
    }
    // Trạng thái chuyến chỉ ở thẻ thông tin đầu trang, không lặp trong thẻ này
    expect(inside.queryByText("Đã đặt xe")).not.toBeInTheDocument();
    // "Nhập tài xế" không còn là nút chính cạnh "Bắt đầu xếp hàng"
    expect(inside.getByRole("button", { name: F.booking.editDriver }).className).not.toMatch(
      /bg-brand/,
    );
    expect(inside.getByRole("button", { name: F.booking.start }).className).toMatch(/bg-brand/);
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
  it("chỉ một hãng đang dùng → chọn sẵn, không phải mở danh sách", async () => {
    const user = userEvent.setup();
    renderLoad(plannedLoad(), {
      get: { "/fulfillment/carriers": () => bePage([CARRIERS[0]]) },
    });
    await user.click(await screen.findByRole("button", { name: F.booking.book }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("combobox")).toHaveTextContent("Giao Hàng Nhanh");
    // VC-11: hãng không có API → còn thiếu giá đã thoả thuận; có giá là gửi được, không phải chọn hãng
    await user.type(
      await within(dialog).findByRole("textbox", { name: /Giá xe đã thoả thuận/ }),
      "1900000",
    );
    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: F.bookDialog.submit })).toBeEnabled(),
    );
  });

  it("nhiều hãng: không chọn sẵn; hãng dùng gần nhất của kho nằm đầu danh sách", async () => {
    const user = userEvent.setup();
    renderLoad(plannedLoad(), {
      get: {
        "/fulfillment/loads": () =>
          bePage([
            ftlRow({
              loadId: "old",
              status: "DISPATCHED",
              carrierId: "car-ghn",
              dispatchedAt: "2026-11-10T03:00:00Z",
            }),
            ftlRow({
              loadId: "recent",
              status: "DISPATCHED",
              carrierId: "car-vtp",
              dispatchedAt: "2026-11-24T03:00:00Z",
            }),
          ]),
      },
    });
    await user.click(await screen.findByRole("button", { name: F.booking.book }));
    const dialog = await screen.findByRole("dialog");
    const trigger = within(dialog).getByRole("combobox");
    expect(trigger).not.toHaveTextContent("Viettel Post");
    await user.click(trigger);
    await waitFor(() =>
      expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
        "Viettel Post",
        "Giao Hàng Nhanh",
        "Ahamove",
      ]),
    );
  });

  it("chọn Ahamove cũng chỉ ra form khai báo tay: giá, biển số, tài xế, mã vận đơn; không giờ hẹn, thứ tự điểm giao, bảng giá hãng, ngân sách chuyến", async () => {
    const user = userEvent.setup();
    renderLoad(plannedLoad());
    await user.click(await screen.findByRole("button", { name: F.booking.book }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: /Ahamove/ }));
    expect(
      await within(dialog).findByRole("textbox", { name: /Giá xe đã thoả thuận/ }),
    ).toBeInTheDocument();
    for (const label of [
      F.bookDialog.vehiclePlate,
      F.bookDialog.driverName,
      F.bookDialog.waybillNo,
    ]) {
      expect(within(dialog).getByLabelText(label, { exact: false })).toBeInTheDocument();
    }
    for (const gone of [
      /Giờ hẹn lấy hàng/,
      /Thứ tự điểm giao/,
      /Giá tham khảo/,
      /Ngân sách chuyến/,
    ]) {
      expect(within(dialog).queryByText(gone)).not.toBeInTheDocument();
    }
    expect(within(dialog).getByRole("button", { name: F.bookDialog.submit })).toBeDisabled();
  });
});

describe("S18-4: hộp 'Xe đã bàn giao'", () => {
  it("một câu 'Đã bàn giao N kiện cho <hãng>', nút Xem biên bản và Đóng", async () => {
    const user = userEvent.setup();
    const full = loadingFtl({
      waybillNo: "GHN-250001",
      shipments: [
        loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", true), parcel("PKG-SO-1-2", true)]),
      ],
    });
    const done: Load = {
      ...full,
      status: "DISPATCHED",
      shipments: [
        loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", true), parcel("PKG-SO-1-2", true)], {
          status: "HANDED_OVER",
        }),
      ],
    };
    renderLoad(full, { post: { [`${PATH}/handover`]: () => done } });
    await user.click(await screen.findByRole("button", { name: L.load.actions.handover }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("checkbox", { name: H.signerIsDriver }));
    await user.click(within(dialog).getByRole("checkbox", { name: H.signedConfirm }));
    await user.click(within(dialog).getByRole("button", { name: H.title }));
    const result = await screen.findByRole("dialog", { name: new RegExp(F.handover.doneTitle) });
    expect(
      within(result).getByText(F.handover.doneSummary(2, "Giao Hàng Nhanh")),
    ).toBeInTheDocument();
    // "Đã bàn giao" không lặp ba lần như trước: tiêu đề + câu tóm tắt + trạng thái lô
    expect(within(result).getByRole("link", { name: H.done.manifest })).toHaveAttribute(
      "href",
      `/admin/loads/${FTL_ID}/manifest`,
    );
    expect(within(result).getByRole("button", { name: H.done.close })).toBeInTheDocument();
  });
});

describe("S18-5 / S20-3: chữ cho người dùng", () => {
  it("lỗi quét lên xe không dùng chữ kỹ thuật 'Máy chủ' hay 'báo kỹ thuật'", () => {
    for (const text of [L.scan.notLoaded, L.scan.invalidResponse]) {
      expect(text).not.toMatch(/Máy chủ|kỹ thuật/);
      expect(text).toMatch(/hãy quét lại/);
    }
  });

  it("một tên cho số điện thoại tài xế: 'Điện thoại tài xế', không lẫn 'SĐT'", () => {
    for (const text of [
      L.field.driverPhone,
      F.bookDialog.driverPhone,
      F.driverDialog.driverPhone,
      H.driverPhone,
      H.moreOpen,
    ])
      expect(text).not.toMatch(/SĐT/);
    expect(H.driverPhone).toBe("Điện thoại tài xế");
  });
});
