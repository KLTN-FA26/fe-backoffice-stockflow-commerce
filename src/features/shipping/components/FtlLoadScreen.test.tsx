import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";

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
const L = UI_LABELS.shipping;
const F = L.ftl;
/** Việc chính của xe chưa phân: dải "Việc tiếp theo" và thẻ "Xe & tài xế" (XR-2). */
const ASSIGN = L.pack.nextStep.planned.button;

type Handler = (body: Record<string, unknown>) => unknown;
interface Handlers {
  handover?: Handler;
}

function renderFtl(actor: TestActor, load: Load, handlers: Handlers = {}) {
  const run = (handler: Handler | undefined) => (_p: unknown, body?: unknown) =>
    (handler ?? (() => load))((body ?? {}) as Record<string, unknown>);
  const spies = mockShippingApi(actor, {
    get: { [PATH]: () => load },
    post: {
      [`${PATH}/handover`]: run(handlers.handover),
    },
  });
  renderShippingScreen(<LoadScreen id={FTL_ID} />);
  return spies;
}

const ready = () => screen.findByRole("heading", { name: `${L.load.title} · ${FTL_ID}` });

describe("Chuyến nguyên xe — xe của kế hoạch (phân xe & tài xế ở AssignmentFlow.test)", () => {
  it("xe chưa phân: hiện mã kế hoạch, số xe, loại xe, nút Phân xe & tài xế; không có đặt xe / bắt đầu xếp / huỷ có kiểm soát", async () => {
    renderFtl(ACTORS.warehouseManager, plannedLoad());
    await ready();
    const card = screen.getByRole("heading", { name: F.planCard }).closest("section");
    expect(within(card as HTMLElement).getByRole("link", { name: "LP-2026-0001" })).toHaveAttribute(
      "href",
      "/admin/load-plans/lp-1",
    );
    expect(within(card as HTMLElement).getByText("TRUCK-1T25")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: ASSIGN }).length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", { name: /Đặt xe|Ghi nhận đặt xe/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Bắt đầu xếp/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Huỷ có kiểm soát/ })).not.toBeInTheDocument();
    // Không còn nhập vận đơn / mã vận đơn
    expect(screen.queryByText(/vận đơn/i)).not.toBeInTheDocument();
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
    expect(
      screen.queryByRole("button", { name: L.assignment.card.reassign }),
    ).not.toBeInTheDocument();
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
