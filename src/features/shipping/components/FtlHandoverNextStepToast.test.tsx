/**
 * WF04 (owner): bàn giao xong → toast có nút "Lô giao →" tới danh sách lô giao, các lô trên xe vừa bàn giao được làm nổi
 * (`?highlight=<shipmentId>,…`); một toast cho mỗi chuyến.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, TOAST_MESSAGES, UI_LABELS, WF04_NEXT_STEP_LABELS } from "@/constants";

import { FTL_ID, ftlParcel, packPrintedLoad } from "../__fixtures__/ftl-load";
import { loadShipment } from "../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { LoadScreen } from "./LoadScreen";

import type { TestActor } from "../__fixtures__/render";
import type { Load } from "../types";

const toast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  info: vi.fn(),
}));
vi.mock("@/components/shared/Toast", () => ({ toast }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  toast.success.mockClear();
  sessionStorage.clear();
});

const PATH = `/fulfillment/loads/${FTL_ID}`;
const L = UI_LABELS.shipping;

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

describe("Bàn giao theo xe — toast việc kế tiếp", () => {
  it("bàn giao xong → nút 'Lô giao →' làm nổi các lô trên xe", async () => {
    const user = userEvent.setup();
    const full = packPrintedLoad({
      shipments: [
        loadShipment("SO-1-S1", [ftlParcel("PKG-SO-1-1", true)]),
        loadShipment("SO-2-S1", [ftlParcel("PKG-SO-2-1", true)]),
      ],
    });
    const done: Load = { ...full, status: "DISPATCHED" };
    renderFtl(ACTORS.warehouseStaff, full, { handover: () => done });
    await user.click(
      (await screen.findAllByRole("button", { name: L.load.actions.handover }))[0] as HTMLElement,
    );
    const dialog = screen.getByRole("dialog");
    for (const box of within(dialog).getAllByRole("checkbox")) await user.click(box);
    await user.click(within(dialog).getByRole("button", { name: L.pack.confirm }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1));
    const [title, , options] = toast.success.mock.calls[0] as [
      string,
      undefined,
      { id: string; action?: { label: string; href: string } },
    ];
    const ids = done.shipments.map((shipment) => shipment.shipmentId).join(",");
    expect(title).toBe(TOAST_MESSAGES.shipping.handedOver);
    expect(options.id).toBe(`handover:${FTL_ID}`);
    expect(options.action).toEqual({
      label: WF04_NEXT_STEP_LABELS.afterHandover,
      href: `${ADMIN_ROUTES.shipments.list}?highlight=${ids}`,
    });
  });

  it("hộp kết quả (chặn bấm ra ngoài) có cùng nút 'Lô giao →', cùng đích làm nổi", async () => {
    const user = userEvent.setup();
    const full = packPrintedLoad({
      shipments: [loadShipment("SO-1-S1", [ftlParcel("PKG-SO-1-1", true)])],
    });
    renderFtl(ACTORS.warehouseStaff, full, { handover: () => ({ ...full, status: "DISPATCHED" }) });
    await user.click(
      (await screen.findAllByRole("button", { name: L.load.actions.handover }))[0] as HTMLElement,
    );
    const dialog = screen.getByRole("dialog");
    for (const box of within(dialog).getAllByRole("checkbox")) await user.click(box);
    await user.click(within(dialog).getByRole("button", { name: L.pack.confirm }));
    const result = await screen.findByRole("dialog", { name: /Xe đã bàn giao/ });
    const link = within(result).getByRole("link", { name: WF04_NEXT_STEP_LABELS.afterHandover });
    expect(link).toHaveAttribute(
      "href",
      `${ADMIN_ROUTES.shipments.list}?highlight=${full.shipments[0]?.shipmentId}`,
    );
  });
});
