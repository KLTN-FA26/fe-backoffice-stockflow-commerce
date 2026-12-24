/**
 * WEB-BACK-0303: sau khi ký bàn giao (chuyến DISPATCHED) mỗi đơn trên chuyến có nút chính "Về đơn SO-…"; chi tiết lô giao có
 * nút "Về đơn SO-…" ở đầu trang. Chỉ khi người xem mở được màn đơn (`sales-orders:VIEW_PAGE` + `:READ`). Không tự chuyển trang.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, ORDER_FLOW_LABELS, ORDER_PERMISSIONS, UI_LABELS } from "@/constants";

import { documentPack } from "../__fixtures__/ftl-load";
import { LOAD_ID, apiLoad, apiShipment, loadShipment, parcel } from "../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { LoadScreen } from "./LoadScreen";
import { ShipmentScreen } from "./ShipmentScreen";

import type { TestActor } from "../__fixtures__/render";
import type { Load } from "../types";

const push = vi.hoisted(() => vi.fn());
const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));

afterEach(() => vi.restoreAllMocks());

const LOAD_PATH = `/fulfillment/loads/${LOAD_ID}`;
const SHIPMENT_PATH = "/fulfillment/shipments/shp-1";
const H = UI_LABELS.shipping.handover;
const FTL = UI_LABELS.shipping.ftl.handover;
const orderPerms = [ORDER_PERMISSIONS.viewPage, ORDER_PERMISSIONS.read];
const withOrder = (actor: TestActor): TestActor => ({
  permissions: [...actor.permissions, ...orderPerms],
});
const back = (number?: string) => ORDER_FLOW_LABELS.backToOrder(number);

const twoOrders = (patch: Partial<Load> = {}) =>
  apiLoad({
    shipments: [
      loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", true)]),
      loadShipment("SO-2-S1", [parcel("PKG-SO-2-1", true)]),
    ],
    ...patch,
  });

function renderLoad(actor: TestActor, load: Load, handover?: () => Load) {
  const spies = mockShippingApi(actor, {
    get: { [LOAD_PATH]: () => load },
    post: handover ? { [`${LOAD_PATH}/handover`]: handover } : {},
  });
  renderShippingScreen(<LoadScreen id={LOAD_ID} />);
  return spies;
}

describe("LoadScreen — nút Về đơn sau khi ký bàn giao", () => {
  it("chuyến DISPATCHED chở hai đơn → mỗi đơn một nút, mở đúng chi tiết đơn", async () => {
    renderLoad(withOrder(ACTORS.warehouseStaff), twoOrders({ status: "DISPATCHED" }));
    const nav = await screen.findByRole("navigation", { name: ORDER_FLOW_LABELS.backToOrdersAria });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.textContent?.trim())).toEqual([back("SO-1"), back("SO-2")]);
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      ADMIN_ROUTES.orders.detail("ord-SO-1-S1"),
      ADMIN_ROUTES.orders.detail("ord-SO-2-S1"),
    ]);
  });

  it("ký bàn giao xong → hộp kết quả có nút Về đơn cho từng đơn; không tự chuyển trang", async () => {
    const user = userEvent.setup();
    const dispatched = twoOrders({ status: "DISPATCHED", version: 5 });
    renderLoad(
      withOrder(ACTORS.warehouseStaff),
      twoOrders({ status: "ASSIGNED", documentPack: documentPack() }),
      () => dispatched,
    );
    expect(screen.queryByRole("link", { name: /^Về đơn/ })).toBeNull();
    await user.click(
      (
        await screen.findAllByRole("button", { name: UI_LABELS.shipping.load.actions.handover })
      )[0] as HTMLElement,
    );
    const dialog = screen.getByRole("dialog");
    for (const box of within(dialog).getAllByRole("checkbox")) await user.click(box);
    await user.click(within(dialog).getByRole("button", { name: UI_LABELS.shipping.pack.confirm }));
    const done = await screen.findByRole("dialog", { name: new RegExp(FTL.doneTitle) });
    expect(within(done).getByRole("link", { name: back("SO-1") })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.orders.detail("ord-SO-1-S1"),
    );
    expect(within(done).getByRole("link", { name: back("SO-2") })).toBeInTheDocument();
    await user.click(within(done).getByRole("button", { name: H.done.close }));
    // Đóng hộp: nút vẫn nằm ở trang chuyến
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getAllByRole("link", { name: /^Về đơn/ })).toHaveLength(2);
    expect(push).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("không có quyền đọc đơn → không có nút Về đơn (chuyến vẫn hiện)", async () => {
    renderLoad(ACTORS.warehouseStaff, twoOrders({ status: "DISPATCHED" }));
    expect(
      await screen.findByRole("region", { name: UI_LABELS.shipping.load.info }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Về đơn/ })).toBeNull();
  });

  it("chuyến chưa bàn giao (ASSIGNED) → chưa có nút", async () => {
    renderLoad(withOrder(ACTORS.warehouseStaff), twoOrders({ status: "ASSIGNED" }));
    expect(
      await screen.findByRole("region", { name: UI_LABELS.shipping.load.info }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Về đơn/ })).toBeNull();
  });
});

describe("ShipmentScreen — nút Về đơn ở đầu trang", () => {
  const renderShipment = (actor: TestActor, patch = {}) => {
    const data = apiShipment(patch);
    mockShippingApi(actor, { get: { [SHIPMENT_PATH]: () => data } });
    renderShippingScreen(<ShipmentScreen id="shp-1" />);
  };

  it("có quyền đơn → nút 'Về đơn SO-…' mở chi tiết đơn, ngoài liên kết số đơn nhỏ trong thông tin", async () => {
    renderShipment(withOrder(ACTORS.warehouseStaff));
    const button = await screen.findByRole("link", { name: back("SO-1") });
    expect(button).toHaveAttribute("href", ADMIN_ROUTES.orders.detail("ord-1"));
    // Liên kết nhỏ của ô "Đơn hàng" vẫn còn (tên truy cập chỉ là số đơn)
    expect(screen.getByRole("link", { name: "SO-1" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.orders.detail("ord-1"),
    );
    expect(push).not.toHaveBeenCalled();
  });

  it("lô thiếu số đơn → 'Về đơn hàng', không bịa số", async () => {
    renderShipment(withOrder(ACTORS.warehouseStaff), { orderNumber: null });
    expect(await screen.findByRole("link", { name: back() })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.orders.detail("ord-1"),
    );
  });

  it("không có quyền đọc đơn → không có nút Về đơn", async () => {
    renderShipment(ACTORS.warehouseStaff);
    expect(await screen.findByRole("heading", { name: "SO-1-S1" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Về đơn/ })).toBeNull();
  });

  it("chỉ có VIEW_PAGE (thiếu READ) → không có nút", async () => {
    renderShipment({
      permissions: [...ACTORS.warehouseStaff.permissions, ORDER_PERMISSIONS.viewPage],
    });
    expect(await screen.findByRole("heading", { name: "SO-1-S1" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Về đơn/ })).toBeNull();
  });
});
