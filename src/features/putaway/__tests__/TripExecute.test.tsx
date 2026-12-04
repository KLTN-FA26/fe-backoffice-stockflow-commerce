import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PUTAWAY_ERROR_MESSAGES, PUTAWAY_EXECUTE_LABELS, PUTAWAY_ROW_STATES } from "@/constants";
import { WorkspaceWarehouseProvider } from "@/lib/workspace";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { MyTripPage } from "../components/trip/TripPages";
import { trip, tripCarton } from "./trip-fixtures";

import type { PutawayTrip } from "../types";

// Màn chuyến dùng router (đóng chuyến → về danh sách Cất hàng)
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

const E = PUTAWAY_EXECUTE_LABELS;
const HCM = { id: "wh-1", prefix: "HCM", name: "Kho Hồ Chí Minh" };

const carton = (n: number, status: "ON_CART" | "PLACED" = "ON_CART") =>
  tripCarton({ putawayTaskId: `t-${n}`, lpn: `LPN-${n}`, assignedLocationCode: "BIN-1", status });
const going = (placed: readonly number[] = []): PutawayTrip =>
  trip({
    status: "IN_PROGRESS",
    startedAt: "2026-11-21T02:10:00Z",
    cartons: [1, 2, 3].map((n) => carton(n, placed.includes(n) ? "PLACED" : "ON_CART")),
  });
const options = (n: number) => ({
  putawayTaskId: `t-${n}`,
  lpn: `LPN-${n}`,
  assignedLocationCode: "BIN-1",
  cartonVolumeM3: 0.05,
  options: [
    {
      locationCode: "BIN-1",
      reason: "SAME_SKU",
      freeVolumeM3: 0.5,
      freeWeightKg: null,
      assigned: true,
    },
    {
      locationCode: "BIN-2",
      reason: "EMPTY",
      freeVolumeM3: 1.2,
      freeWeightKg: null,
      assigned: false,
    },
  ],
});

/**
 * Màn thực hiện cất hàng trên web (WF-05 giao lại, chốt 2026-12-02): đổi ô kệ gửi BE (chỗ giữ dời theo), "Cất toàn bộ"
 * chạy lần lượt, lỗi một phần hiện trên đúng dòng, bấm lại chỉ xử lý thùng chưa cất (scenario 15, 16, 20).
 */
describe("Thực hiện cất hàng — danh sách LPN", () => {
  afterEach(() => vi.restoreAllMocks());

  function setup(placements: (lpn: string) => void) {
    let placed: number[] = [];
    const current = () => going(placed);
    const spies = mockApi("WAREHOUSE_STAFF", {
      get: {
        "/putaway-trips/current": () => current(),
        "/putaway-trips/trip-1/bin-options": () =>
          [1, 2, 3].filter((n) => !placed.includes(n)).map(options),
      },
      post: {
        "/putaway-trips/trip-1/placements": (_p, body) => {
          const lpn = (body as { lpn: string }).lpn;
          placements(lpn);
          placed = [...placed, Number(lpn.replace("LPN-", ""))];
          return current();
        },
      },
      put: {
        "/putaway-trips/trip-1/cartons/LPN-2/assignment": () => current(),
      },
    });
    renderScreen(
      <WorkspaceWarehouseProvider value={HCM}>
        <MyTripPage />
      </WorkspaceWarehouseProvider>,
      "WAREHOUSE_STAFF",
    );
    return spies;
  }

  it("Cất toàn bộ: lần lượt từng thùng (không song song), lỗi một thùng không dừng thùng sau; bấm lại chỉ cất thùng còn lại", async () => {
    const user = userEvent.setup();
    let failOnce = true;
    const order: string[] = [];
    const { post } = setup((lpn) => {
      order.push(lpn);
      if (lpn === "LPN-2" && failOnce) {
        failOnce = false;
        throw apiError(409, "LOCATION_CAPACITY_EXCEEDED");
      }
    });
    await user.click(await screen.findByRole("button", { name: E.putAll }));
    await waitFor(() => expect(order).toEqual(["LPN-1", "LPN-2", "LPN-3"]));
    expect(await screen.findByText(E.resultFailed(1))).toBeInTheDocument();
    expect(screen.getByText(PUTAWAY_ERROR_MESSAGES.LOCATION_CAPACITY_EXCEEDED)).toBeInTheDocument();
    expect(await screen.findByText(E.progress(2, 3))).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: E.putAll }));
    await waitFor(() => expect(order).toEqual(["LPN-1", "LPN-2", "LPN-3", "LPN-2"]));
    expect(post).toHaveBeenCalledTimes(4);
    expect(await screen.findByText(E.resultOk(1))).toBeInTheDocument();
  });

  it("dòng chỉ thành Đã cất khi BE trả lời; thùng đã cất không còn nút Cất hàng", async () => {
    const user = userEvent.setup();
    setup(() => undefined);
    await user.click(await screen.findByRole("button", { name: E.putAwayOf("LPN-1") }));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: E.putAwayOf("LPN-1") })).not.toBeInTheDocument(),
    );
    const list = screen.getByRole("list", { name: E.listTitle });
    expect(within(list).getAllByText(PUTAWAY_ROW_STATES.PLACED)).toHaveLength(1);
  });

  it("đổi ô kệ trong dropdown → PUT chọn ô kệ cho đúng thùng (BE dời chỗ giữ, kiểm sức chứa)", async () => {
    const user = userEvent.setup();
    const { put } = setup(() => undefined);
    await user.click(await screen.findByRole("combobox", { name: E.binLabel("LPN-2") }));
    await user.click(await screen.findByRole("option", { name: E.optionLabel("BIN-2", "1,2") }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(put.mock.calls[0]?.[0]).toBe("/putaway-trips/trip-1/cartons/LPN-2/assignment");
    expect(put.mock.calls[0]?.[1]).toEqual({ locationCode: "BIN-2" });
  });
});
