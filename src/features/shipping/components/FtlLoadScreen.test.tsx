import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SHIPPING_ERROR_MESSAGES as ERR, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { FTL_ID, ftlLoad, ftlParcel, packPrintedLoad, plannedLoad } from "../__fixtures__/ftl-load";
import { loadShipment } from "../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { LoadScreen } from "./LoadScreen";

import type { TestActor } from "../__fixtures__/render";
import type { Load } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

const PATH = `/fulfillment/loads/${FTL_ID}`;
/** Ô giá đã thoả thuận (VC-11, bắt buộc) — nhãn có dấu *. */
const AGREED_PRICE = /Giá xe đã thoả thuận/;
const L = UI_LABELS.shipping;
const F = L.ftl;
/** Việc chính của xe chưa đặt nằm ở dải "Việc tiếp theo" (SPEC 04/12/2026). */
const BOOK = L.pack.nextStep.planned.button;

type Handler = (body: Record<string, unknown>) => unknown;
interface Handlers {
  booking?: Handler;
  bookingCancellation?: Handler;
  handover?: Handler;
}

function renderFtl(actor: TestActor, load: Load, handlers: Handlers = {}) {
  const run = (handler: Handler | undefined) => (_p: unknown, body?: unknown) =>
    (handler ?? (() => load))((body ?? {}) as Record<string, unknown>);
  const spies = mockShippingApi(actor, {
    get: { [PATH]: () => load },
    post: {
      [`${PATH}/booking`]: run(handlers.booking),
      [`${PATH}/booking-cancellation`]: run(handlers.bookingCancellation),
      [`${PATH}/handover`]: run(handlers.handover),
    },
  });
  renderShippingScreen(<LoadScreen id={FTL_ID} />);
  return spies;
}

const ready = () => screen.findByRole("heading", { name: `${L.load.title} · ${FTL_ID}` });

describe("Chuyến nguyên xe — xe của kế hoạch và đặt xe", () => {
  it("xe chưa đặt: hiện mã kế hoạch, số xe, loại xe, nút Đặt xe; không có nút bắt đầu xếp / huỷ có kiểm soát", async () => {
    renderFtl(ACTORS.warehouseManager, plannedLoad());
    await ready();
    const card = screen.getByRole("heading", { name: F.planCard }).closest("section");
    expect(within(card as HTMLElement).getByRole("link", { name: "LP-2026-0001" })).toHaveAttribute(
      "href",
      "/admin/load-plans/lp-1",
    );
    expect(within(card as HTMLElement).getByText("TRUCK-1T25")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: BOOK })).toBeInTheDocument();
    // Không còn bước "Bắt đầu xếp xe" và huỷ có kiểm soát (SPEC 04/12/2026)
    expect(screen.queryByRole("button", { name: /Bắt đầu xếp/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Huỷ có kiểm soát/ })).not.toBeInTheDocument();
  });

  it("xe đã đặt chuyến trước bị huỷ: hiện lý do lần đặt xe trước", async () => {
    renderFtl(
      ACTORS.warehouseStaff,
      plannedLoad({
        bookingCancelReason: "Bên cung cấp xe báo hết xe",
        bookingCancelledAt: "2026-10-21T02:00:00Z",
      }),
    );
    await ready();
    expect(screen.getByText(/Bên cung cấp xe báo hết xe/)).toBeInTheDocument();
  });

  it("đặt xe: biển số + tài xế + SĐT + giá (không chọn hãng) → POST /booking đúng body", async () => {
    const user = userEvent.setup();
    const booked = ftlLoad();
    const { post } = renderFtl(ACTORS.warehouseStaff, plannedLoad(), { booking: () => booked });
    await user.click(await screen.findByRole("button", { name: BOOK }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByRole("combobox")).not.toBeInTheDocument();
    // Chưa nhập gì → chưa gửi được
    expect(within(dialog).getByRole("button", { name: F.bookDialog.submit })).toBeDisabled();
    await user.type(
      within(dialog).getByLabelText(F.bookDialog.vehiclePlate, { exact: false }),
      "51C-628.14",
    );
    await user.type(
      within(dialog).getByLabelText(F.bookDialog.driverName, { exact: false }),
      "Lê Văn Xế",
    );
    await user.type(
      within(dialog).getByLabelText(F.bookDialog.driverPhone, { exact: false }),
      "0903111222",
    );
    // VC-11: giá đã thoả thuận (chưa VAT) bắt buộc mới gửi được
    expect(within(dialog).getByRole("button", { name: F.bookDialog.submit })).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox", { name: AGREED_PRICE }), "1900000");
    await user.click(within(dialog).getByRole("button", { name: F.bookDialog.submit }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${PATH}/booking`, {
        vehiclePlate: "51C-628.14",
        driverName: "Lê Văn Xế",
        driverPhone: "0903111222",
        agreedPrice: 1_900_000,
      }),
    );
    // Chuyến sang VEHICLE_BOOKED: hộp thoại đóng
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("lỗi 409 INVALID_LOAD_TRANSITION khi đặt xe → lỗi tiếng Việt trong hộp thoại, hộp thoại giữ nguyên", async () => {
    const user = userEvent.setup();
    const { post } = renderFtl(ACTORS.warehouseStaff, plannedLoad());
    post.mockRejectedValueOnce(new ApiError(409, "INVALID_LOAD_TRANSITION", "en"));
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
    await user.type(within(dialog).getByRole("textbox", { name: AGREED_PRICE }), "1900000");
    await user.click(within(dialog).getByRole("button", { name: F.bookDialog.submit }));
    expect(await within(dialog).findByText(ERR.INVALID_LOAD_TRANSITION)).toBeInTheDocument();
  });

  it("xe đã đặt: hiện biển số, tài xế, không có hãng; sửa thông tin đặt xe mở hộp thoại có sẵn giá trị", async () => {
    const user = userEvent.setup();
    renderFtl(ACTORS.warehouseStaff, ftlLoad());
    await ready();
    expect(screen.queryByText("Giao Hàng Nhanh")).not.toBeInTheDocument();
    expect(screen.queryByText(/Hãng/)).not.toBeInTheDocument();
    expect(screen.getAllByText("51C-628.14").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: F.booking.rebook }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText(F.bookDialog.vehiclePlate, { exact: false })).toHaveValue(
      "51C-628.14",
    );
  });

  it("xe chưa có tài xế: nút Nhập tài xế → PUT /driver {driverName, driverPhone?}; đã có tài xế đổi thành Sửa tài xế", async () => {
    const user = userEvent.setup();
    const noDriver = ftlLoad({ driverName: undefined, driverPhone: undefined });
    const saved = ftlLoad({ driverName: "Lê Văn Tài", driverPhone: "0901", version: 4 });
    let current = noDriver;
    const { put } = mockShippingApi(ACTORS.warehouseStaff, {
      get: { [PATH]: () => current },
      put: {
        [`${PATH}/driver`]: () => {
          current = saved;
          return saved;
        },
      },
    });
    renderShippingScreen(<LoadScreen id={FTL_ID} />);
    await user.click(await screen.findByRole("button", { name: F.booking.moreActions }));
    await user.click(await screen.findByRole("button", { name: F.booking.enterDriver }));
    const dialog = await screen.findByRole("dialog");
    const submit = within(dialog).getByRole("button", { name: F.driverDialog.submit });
    expect(submit).toBeDisabled();
    await user.type(
      within(dialog).getByLabelText(F.driverDialog.driverName, { exact: false }),
      "Lê Văn Tài",
    );
    await user.type(within(dialog).getByLabelText(F.driverDialog.driverPhone), "0901");
    await user.click(submit);
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(`${PATH}/driver`, {
        driverName: "Lê Văn Tài",
        driverPhone: "0901",
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.click(await screen.findByRole("button", { name: F.booking.moreActions }));
    expect(await screen.findByRole("button", { name: F.booking.editDriver })).toBeInTheDocument();
  });

  it("lỗi 409 INVALID_LOAD_TRANSITION khi nhập tài xế hiện trong hộp thoại", async () => {
    const user = userEvent.setup();
    mockShippingApi(ACTORS.warehouseStaff, {
      get: {
        [PATH]: () => ftlLoad({ driverName: undefined }),
      },
      put: {
        [`${PATH}/driver`]: () => {
          throw new ApiError(409, "INVALID_LOAD_TRANSITION", "en");
        },
      },
    });
    renderShippingScreen(<LoadScreen id={FTL_ID} />);
    await user.click(await screen.findByRole("button", { name: F.booking.moreActions }));
    await user.click(await screen.findByRole("button", { name: F.booking.enterDriver }));
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByLabelText(F.driverDialog.driverName, { exact: false }),
      "Lái",
    );
    await user.click(within(dialog).getByRole("button", { name: F.driverDialog.submit }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(ERR.INVALID_LOAD_TRANSITION);
  });

  it("huỷ đặt xe cần lý do → POST /booking-cancellation {reason}", async () => {
    const user = userEvent.setup();
    const { post } = renderFtl(ACTORS.warehouseStaff, ftlLoad(), {
      bookingCancellation: () => plannedLoad({ bookingCancelReason: "Hãng huỷ" }),
    });
    await user.click(await screen.findByRole("button", { name: F.booking.moreActions }));
    await user.click(await screen.findByRole("button", { name: F.booking.cancel }));
    const dialog = screen.getByRole("dialog");
    const confirm = within(dialog).getByRole("button", { name: F.cancelBookingDialog.confirm });
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox"), "Hãng huỷ");
    await user.click(confirm);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${PATH}/booking-cancellation`, { reason: "Hãng huỷ" }),
    );
    expect(await screen.findByRole("button", { name: BOOK })).toBeInTheDocument();
  });

  it("gate theo mã quyền: chỉ xem (không có fulfillment-dispatch:UPDATE) không có nút đặt xe / huỷ", async () => {
    renderFtl(ACTORS.orderCoordinator, ftlLoad());
    await ready();
    for (const name of [
      F.booking.rebook,
      F.booking.cancel,
      F.booking.enterDriver,
      F.booking.editDriver,
    ]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
    // Vẫn xem được thông tin đặt xe (biển số), không có hãng
    expect(screen.getAllByText("51C-628.14").length).toBeGreaterThan(0);
  });

  it("xe huỷ sau khi đã đặt: nhắc huỷ xe đã đặt với nhà xe, kèm biển số và lý do tự huỷ", async () => {
    renderFtl(
      ACTORS.warehouseStaff,
      ftlLoad({
        status: "CANCELLED",
        carrierBookingToCancel: true,
        cancelledAt: "2026-10-21T04:00:00Z",
        cancelReason: "auto-cancelled: nothing to carry - order SO-9 cancelled",
        shipments: [],
        shipmentCount: 0,
        expectedPackageCount: 0,
        loadedPackageCount: 0,
      }),
    );
    expect(await screen.findByText(F.bookingToCancel.title)).toBeInTheDocument();
    const notice = screen.getByText(F.bookingToCancel.title).parentElement as HTMLElement;
    expect(within(notice).getByText(/51C-628\.14/)).toBeInTheDocument();
    // Chỉ câu tiếng Việt — lý do tiếng Anh của BE không được in ra
    expect(within(notice).getByText(F.bookingToCancel.autoCancelled)).toBeInTheDocument();
    expect(screen.queryByText(/auto-cancelled/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/nothing to carry/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: F.booking.rebook })).not.toBeInTheDocument();
  });

  it("xe huỷ do người dùng (không phải tự huỷ) và còn đặt xe ngoài: hiện nguyên lý do người nhập", async () => {
    renderFtl(
      ACTORS.warehouseStaff,
      ftlLoad({
        status: "CANCELLED",
        carrierBookingToCancel: true,
        cancelledAt: "2026-10-21T04:00:00Z",
        cancelReason: "Kế hoạch mở lại",
        shipments: [],
        shipmentCount: 0,
        expectedPackageCount: 0,
        loadedPackageCount: 0,
      }),
    );
    const notice = (await screen.findByText(F.bookingToCancel.title)).parentElement as HTMLElement;
    expect(
      within(notice).getByText(`${F.bookingToCancel.reason} Kế hoạch mở lại`),
    ).toBeInTheDocument();
    expect(within(notice).queryByText(F.bookingToCancel.autoCancelled)).not.toBeInTheDocument();
  });

  it("xe huỷ mà không còn đặt xe ngoài hệ thống: không hiện nhắc huỷ", async () => {
    renderFtl(
      ACTORS.warehouseStaff,
      plannedLoad({ status: "CANCELLED", cancelledAt: "2026-10-21T04:00:00Z", cancelReason: "x" }),
    );
    await ready();
    expect(screen.queryByText(F.bookingToCancel.title)).not.toBeInTheDocument();
  });
});

describe("Bàn giao theo xe — kết quả", () => {
  it("xe không phải xe cuối: lô còn READY_TO_DISPATCH hiện 'Chờ xe cuối', lô đã đi hiện 'Đã bàn giao'; tiêu đề 'Xe đã bàn giao'", async () => {
    const user = userEvent.setup();
    const full = packPrintedLoad({
      shipments: [
        loadShipment("SO-1-S1", [ftlParcel("PKG-SO-1-1", true)]),
        loadShipment("SO-2-S1", [ftlParcel("PKG-SO-2-1", true)]),
      ],
    });
    const done: Load = {
      ...full,
      status: "DISPATCHED",
      shipments: [
        { ...(full.shipments[0] as Load["shipments"][number]), status: "READY_TO_DISPATCH" },
        { ...(full.shipments[1] as Load["shipments"][number]), status: "HANDED_OVER" },
      ],
    };
    renderFtl(ACTORS.warehouseStaff, full, { handover: () => done });
    await user.click(
      (await screen.findAllByRole("button", { name: L.load.actions.handover }))[0] as HTMLElement,
    );
    const dialog = screen.getByRole("dialog");
    for (const box of within(dialog).getAllByRole("checkbox")) await user.click(box);
    await user.click(within(dialog).getByRole("button", { name: L.pack.confirm }));
    const result = await screen.findByRole("dialog", { name: new RegExp(F.handover.doneTitle) });
    const rows = within(result).getAllByRole("listitem");
    expect(
      within(rows[0] as HTMLElement).getByText(F.handover.shipmentStatus.READY_TO_DISPATCH),
    ).toBeInTheDocument();
    expect(
      within(rows[1] as HTMLElement).getByText(F.handover.shipmentStatus.HANDED_OVER),
    ).toBeInTheDocument();
  });
});
