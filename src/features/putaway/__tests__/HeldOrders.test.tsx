import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PUTAWAY_HELD_ORDER_LABELS, PUTAWAY_TRIP_ERROR_MESSAGES } from "@/constants";
import { WorkspaceWarehouseProvider } from "@/lib/workspace";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { MyTripPage } from "../components/trip/TripPages";
import { trip } from "./trip-fixtures";

import type { HeldCartonState } from "../types";

const L = PUTAWAY_HELD_ORDER_LABELS;
const D = L.drawer;
const HCM = { id: "wh-1", prefix: "HCM", name: "Kho Hồ Chí Minh" };
const LOADING = trip({ cartons: [] });

const held = (states: Record<string, HeldCartonState>) => {
  const cartons = Object.entries(states).map(([lpn, state], index) => ({
    putawayTaskId: `t-${index}`,
    lpn,
    sku: "CUP-12OZ",
    lotNumber: "L1",
    quantity: 24,
    locationCode: "HCM-DSP01",
    state,
  }));
  return [
    {
      orderId: "o-1",
      orderNumber: "SO-20261202-000001",
      status: "ON_HOLD",
      holdReason: "DELIVERY_FAILED",
      eligible: cartons.filter((c) => c.state === "ELIGIBLE").length,
      onThisTrip: cartons.filter((c) => c.state === "ON_THIS_TRIP").length,
      locations: ["HCM-DSP01"],
      cartons,
    },
  ];
};

/**
 * Màn lập chuyến — đơn hàng đang tạm giữ (WF-05 giao lại, chốt 2026-12-02): đơn ON_HOLD có thùng hoàn về ở khu xuất
 * hàng; panel bên phải quét từng LPN / tất cả bằng đúng lệnh quét của chuyến (scenario 8–12).
 */
describe("Đơn hàng đang tạm giữ trên màn lập chuyến", () => {
  afterEach(() => vi.restoreAllMocks());

  function setup(orders: () => unknown, load: (lpn: string) => void = () => undefined) {
    const spies = mockApi("WAREHOUSE_MANAGER", {
      get: {
        "/putaway-trips/current": () => LOADING,
        "/putaway-trips/held-orders": () => orders(),
      },
      post: {
        "/putaway-trips/trip-1/cartons": (_p, body) => {
          load((body as { lpn: string }).lpn);
          return LOADING;
        },
      },
    });
    renderScreen(
      <WorkspaceWarehouseProvider value={HCM}>
        <MyTripPage />
      </WorkspaceWarehouseProvider>,
      "WAREHOUSE_MANAGER",
    );
    return spies;
  }

  it("liệt kê đơn ON_HOLD với số LPN đủ điều kiện và khu xuất hàng; hỏi đúng kho + chuyến", async () => {
    const { get } = setup(() => held({ "LPN-1": "ELIGIBLE", "LPN-2": "ELIGIBLE" }));
    const row = await screen.findByRole("row", { name: /SO-20261202-000001/ });
    expect(within(row).getByText("HCM-DSP01")).toBeInTheDocument();
    expect(within(row).getByText("2")).toBeInTheDocument();
    const call = get.mock.calls.find(([url]) => url === "/putaway-trips/held-orders");
    expect(call?.[1]).toMatchObject({ params: { warehouseId: "wh-1", tripId: "trip-1" } });
  });

  it("không có đơn nào → thông báo rỗng trong bảng; lỗi tải → Thử lại", async () => {
    setup(() => []);
    expect(await screen.findByText(L.empty)).toBeInTheDocument();
  });

  it("mở panel bằng bấm dòng: tổng LPN, đã quét, vị trí, trạng thái quét; Quét gửi đúng LPN (scenario 8)", async () => {
    const user = userEvent.setup();
    const sent: string[] = [];
    setup(
      () => held({ "LPN-1": "ELIGIBLE", "LPN-2": "ON_THIS_TRIP", "LPN-3": "ON_ANOTHER_TRIP" }),
      (lpn) => sent.push(lpn),
    );
    await user.click(await screen.findByText("SO-20261202-000001"));
    const panel = await screen.findByRole("dialog");
    expect(within(panel).getByText(D.scanned(1, 2))).toBeInTheDocument();
    expect(within(panel).getByText(D.states.ON_ANOTHER_TRIP)).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: D.scanOf("LPN-2") })).toBeDisabled();
    expect(within(panel).getByRole("button", { name: D.scanOf("LPN-3") })).toBeDisabled();
    await user.click(within(panel).getByRole("button", { name: D.scanOf("LPN-1") }));
    await waitFor(() => expect(sent).toEqual(["LPN-1"]));
  });

  it("Quét tất cả: chỉ LPN chưa quét, lần lượt; một LPN lỗi hiện lý do trên dòng (scenario 9, 10, 11)", async () => {
    const user = userEvent.setup();
    const sent: string[] = [];
    setup(
      () =>
        held({
          "LPN-1": "ELIGIBLE",
          "LPN-2": "ON_THIS_TRIP",
          "LPN-3": "ELIGIBLE",
          "LPN-4": "ELIGIBLE",
        }),
      (lpn) => {
        sent.push(lpn);
        if (lpn === "LPN-3") throw apiError(409, "PUTAWAY_TASK_ON_ANOTHER_TRIP");
      },
    );
    await user.click(await screen.findByText("SO-20261202-000001"));
    const panel = await screen.findByRole("dialog");
    await user.click(within(panel).getByRole("button", { name: D.scanAll }));
    await waitFor(() => expect(sent).toEqual(["LPN-1", "LPN-3", "LPN-4"]));
    expect(await within(panel).findByText(D.resultFailed(1))).toBeInTheDocument();
    expect(
      within(panel).getByText(PUTAWAY_TRIP_ERROR_MESSAGES.PUTAWAY_TASK_ON_ANOTHER_TRIP),
    ).toBeInTheDocument();
  });
});
