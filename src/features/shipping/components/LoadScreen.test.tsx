import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";

import { documentPack } from "../__fixtures__/ftl-load";
import { LOAD_ID, apiLoad, loadShipment, parcel } from "../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { LoadScreen } from "./LoadScreen";

import type { TestActor } from "../__fixtures__/render";
import type { Load } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const PATH = `/fulfillment/loads/${LOAD_ID}`;
const L = UI_LABELS.shipping;
const P = L.pack;

/** Xe đã đặt, một lô, đủ thông tin để in bộ chứng từ. */
const bookedLoad = (patch: Partial<Load> = {}) =>
  apiLoad({
    status: "VEHICLE_BOOKED",
    shipments: [loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", false)])],
    ...patch,
  });

function renderLoad(actor: TestActor, load: Load) {
  const spies = mockShippingApi(actor, { get: { [PATH]: () => load } });
  renderShippingScreen(<LoadScreen id={LOAD_ID} />);
  return spies;
}

/** Thẻ "Thông tin chuyến": các giá trị cùng có ở thẻ Đặt xe / Mã vận đơn nên phải tìm trong đúng thẻ. */
const infoCard = () =>
  within(screen.getByRole("heading", { name: L.load.info }).closest("section") as HTMLElement);

describe("LoadScreen — thông tin chuyến", () => {
  it("thẻ thông tin hiện xe, tài xế, mã vận đơn (không hãng) và các bước vòng đời; không còn ô quét hay thanh tiến độ kiện", async () => {
    renderLoad(ACTORS.warehouseStaff, bookedLoad());
    expect(
      await screen.findByRole("heading", { name: `${L.load.title} · ${LOAD_ID}` }),
    ).toBeInTheDocument();
    const info = infoCard();
    expect(info.queryByText(/Hãng|Giao Hàng Nhanh/)).not.toBeInTheDocument();
    expect(info.getByText("51C-628.14")).toBeInTheDocument();
    expect(info.getByText("Lê Văn Xế")).toBeInTheDocument();
    expect(info.getByText(L.waybill.card.number)).toBeInTheDocument();
    expect(info.getByText("SFC-HAN-261021-001-1")).toBeInTheDocument();
    for (const step of P.lifecycle.steps) expect(info.getByText(step)).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    // "Thử quét" chỉ đọc (BE không ghi gì) — ô duy nhất còn lại
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
  });

  it("chuyến chưa có mã vận đơn: ô mã vận đơn của thẻ thông tin hiện dấu gạch, không hiện mã cũ", async () => {
    renderLoad(ACTORS.warehouseStaff, bookedLoad({ waybillNo: undefined }));
    await screen.findByRole("heading", { name: `${L.load.title} · ${LOAD_ID}` });
    const info = screen.getByRole("heading", { name: L.load.info }).closest("section");
    const item = within(info as HTMLElement).getByText(L.waybill.card.number)
      .parentElement as HTMLElement;
    expect(within(item).getByText("—")).toBeInTheDocument();
    expect(screen.queryByText("SFC-HAN-261021-001-1")).not.toBeInTheDocument();
  });

  it("mỗi lô liên kết sang chi tiết lô giao", async () => {
    renderLoad(ACTORS.warehouseStaff, apiLoad());
    const link = await screen.findByRole("link", { name: "SO-1-S1" });
    expect(link).toHaveAttribute("href", "/admin/shipments/shp-SO-1-S1");
  });
});

describe("LoadScreen — gate mã quyền / trạng thái", () => {
  it.each([
    ["nhân viên kho", ACTORS.warehouseStaff, true],
    ["quản lý kho", ACTORS.warehouseManager, true],
    ["điều phối đơn hàng", ACTORS.orderCoordinator, false],
    ["chỉ xem", ACTORS.viewOnly, false],
  ])("%s: nút In bộ chứng từ / Xác nhận bàn giao theo mã quyền", async (_n, actor, can) => {
    renderLoad(actor, bookedLoad({ documentPack: documentPack() }));
    await screen.findByRole("heading", { name: `${L.load.title} · ${LOAD_ID}` });
    const present = (name: string) => screen.queryAllByRole("button", { name }).length > 0;
    expect(present(L.load.actions.handover)).toBe(can);
  });

  it("chưa in bộ chứng từ: nút chính là In bộ chứng từ", async () => {
    renderLoad(ACTORS.warehouseStaff, bookedLoad());
    expect(await screen.findByRole("button", { name: P.printPack })).toBeEnabled();
  });

  it("chuyến đã bàn giao: không In bộ chứng từ / Xác nhận bàn giao, không dải nhắc in", async () => {
    renderLoad(
      ACTORS.warehouseManager,
      bookedLoad({ status: "DISPATCHED", dispatchedAt: "2026-10-21T03:00:00Z" }),
    );
    await screen.findByRole("heading", { name: `${L.load.title} · ${LOAD_ID}` });
    expect(screen.queryByRole("button", { name: P.printPack })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.load.actions.handover })).not.toBeInTheDocument();
    expect(screen.queryByText(P.nextStep.printPack.text)).not.toBeInTheDocument();
  });

  it("chuyến đã bàn giao: người chỉ xem không có nút bộ chứng từ", async () => {
    renderLoad(
      ACTORS.viewOnly,
      bookedLoad({ status: "DISPATCHED", dispatchedAt: "2026-10-21T03:00:00Z" }),
    );
    await screen.findByRole("heading", { name: `${L.load.title} · ${LOAD_ID}` });
    expect(screen.queryByRole("button", { name: P.viewPack })).not.toBeInTheDocument();
  });
});
