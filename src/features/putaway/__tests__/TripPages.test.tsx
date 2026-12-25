import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  PUTAWAY_ERROR_MESSAGES,
  PUTAWAY_EXECUTE_LABELS,
  PUTAWAY_TRIP_ERROR_MESSAGES,
  PUTAWAY_TRIP_LABELS,
  UI_LABELS,
} from "@/constants";
import { PERMISSION_UI } from "@/constants/permissions";
import { WorkspaceWarehouseProvider } from "@/lib/workspace";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { MyTripPage, TripPage } from "../components/trip/TripPages";
import { trip, tripCarton } from "./trip-fixtures";

import type { ReactElement } from "react";
import type { TestRole } from "@/test/api-screen";
import type { PutawayTrip } from "../types";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push, replace, prefetch: vi.fn() }),
}));

const L = PUTAWAY_TRIP_LABELS;
const E = PUTAWAY_EXECUTE_LABELS;
const page = <T,>(items: T[]) => ({
  items,
  page: 0,
  size: 200,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});
const WAREHOUSES = page([{ id: "wh-1", prefix: "HCM", name: "Kho Hồ Chí Minh", status: "ACTIVE" }]);
const GOING = trip({
  status: "IN_PROGRESS",
  startLocationCode: "HCM-RCV01",
  startedAt: "2026-11-21T02:10:00Z",
  cartons: [
    tripCarton({ lpn: "LPN-1", assignedLocationCode: "BIN-1", stopSequence: 1, holding: true }),
    tripCarton({
      putawayTaskId: "t-2",
      lpn: "LPN-2",
      assignedLocationCode: "BIN-1",
      stopSequence: 1,
      holding: false,
    }),
  ],
  stops: [{ sequence: 1, locationCode: "BIN-1", lpns: ["LPN-1", "LPN-2"] }],
});
/** BE `/bin-options`: BIN-1 gán sẵn (gợi ý khi bắt đầu đi), BIN-2 còn chỗ — sức chứa m³ đã trừ chỗ giữ của thùng khác. */
const option = (locationCode: string, freeVolumeM3: number, assigned: boolean) => ({
  locationCode,
  reason: "EMPTY",
  freeVolumeM3,
  freeWeightKg: null,
  assigned,
});
const BIN_OPTIONS = [
  {
    putawayTaskId: "t-1",
    lpn: "LPN-1",
    assignedLocationCode: "BIN-1",
    cartonVolumeM3: 0.036,
    options: [option("BIN-1", 0.85, true), option("BIN-2", 0.4, false)],
  },
  {
    putawayTaskId: "t-2",
    lpn: "LPN-2",
    assignedLocationCode: "BIN-1",
    cartonVolumeM3: 0.036,
    options: [option("BIN-1", 0.814, true), option("BIN-2", 0.4, false)],
  },
];

function setup(
  role: TestRole,
  current: PutawayTrip | null,
  post: Record<string, (p: unknown, b?: unknown) => unknown> = {},
  binOptions: unknown = BIN_OPTIONS,
) {
  const spies = mockApi(role, {
    get: {
      "/putaway-trips/current": () => current,
      "/putaway-trips/trip-1": () => current,
      "/putaway-trips/trip-1/bin-options": () => binOptions,
      "/warehouses": () => WAREHOUSES,
    },
    post,
  });
  return spies;
}

const HCM = { id: "wh-1", prefix: "HCM", name: "Kho Hồ Chí Minh" };
const BD = { id: "wh-bd", prefix: "BD", name: "Kho Bình Dương" };
const inTab = (ui: ReactElement, warehouse = HCM) => (
  <WorkspaceWarehouseProvider value={warehouse}>{ui}</WorkspaceWarehouseProvider>
);

afterEach(() => {
  vi.restoreAllMocks();
  push.mockClear();
  replace.mockClear();
});

describe("MyTripPage (docs 05 §4.5)", () => {
  it("chưa có chuyến (vừa đóng xong / link cũ) → về danh sách Cất hàng của kho, không còn thẻ Mở chuyến", async () => {
    setup("WAREHOUSE_STAFF", null);
    renderScreen(inTab(<MyTripPage />), "WAREHOUSE_STAFF");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin/warehouse-map/HCM/putaway"));
    expect(screen.queryByRole("button", { name: L.start.submit })).not.toBeInTheDocument();
  });

  it("chuyến đang mở ở kho khác → báo kèm link sang kho đó, không hiện thao tác chuyến", async () => {
    setup("WAREHOUSE_STAFF", { ...GOING, warehouseId: "wh-1" });
    renderScreen(inTab(<MyTripPage />, BD), "WAREHOUSE_STAFF");
    expect(await screen.findByText("Bạn đang có chuyến mở ở kho HCM")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: L.elsewhere.open })).toHaveAttribute(
      "href",
      "/admin/warehouse-map/HCM/putaway/trip",
    );
    expect(screen.queryByLabelText(L.place.bin)).not.toBeInTheDocument();
  });

  it("LOADING của mình: quét LPN + Enter → xếp lên xe; xe rỗng khoá Bắt đầu đi", async () => {
    const user = userEvent.setup();
    const { post } = setup("WAREHOUSE_STAFF", trip(), {
      "/putaway-trips/trip-1/cartons": () => trip({ cartons: [tripCarton()] }),
    });
    renderScreen(inTab(<MyTripPage />), "WAREHOUSE_STAFF");
    expect(await screen.findByRole("button", { name: L.load.depart })).toBeDisabled();
    expect(screen.getByText(L.load.emptyCart)).toBeInTheDocument();
    await user.type(screen.getByLabelText(L.load.field), "LPN-1{Enter}");
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]?.[1]).toEqual({ lpn: "LPN-1" });
  });

  it("thùng đang trên xe người khác → lỗi dưới ô quét (BR-15)", async () => {
    const user = userEvent.setup();
    setup("WAREHOUSE_STAFF", trip(), {
      "/putaway-trips/trip-1/cartons": () => {
        throw apiError(409, "PUTAWAY_TASK_ON_ANOTHER_TRIP");
      },
    });
    renderScreen(inTab(<MyTripPage />), "WAREHOUSE_STAFF");
    await user.type(await screen.findByLabelText(L.load.field), "LPN-9{Enter}");
    // ScanInput: câu lỗi đọc qua vùng alert (và một dòng nhìn thấy, aria-hidden)
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        PUTAWAY_TRIP_ERROR_MESSAGES.PUTAWAY_TASK_ON_ANOTHER_TRIP,
      ),
    );
  });

  it("IN_PROGRESS (WF-05 giao lại): không còn ô nhập mã ô kệ / LPN; dòng LPN có ô kệ gợi ý + sức chứa còn lại; Cất hàng gửi {locationCode, lpn}", async () => {
    const user = userEvent.setup();
    const { post } = setup("WAREHOUSE_STAFF", GOING, {
      "/putaway-trips/trip-1/placements": () => GOING,
    });
    renderScreen(inTab(<MyTripPage />), "WAREHOUSE_STAFF");
    const putAway = await screen.findByRole("button", { name: E.putAwayOf("LPN-1") });
    expect(screen.queryByLabelText(L.place.bin)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(L.place.lpn)).not.toBeInTheDocument();
    expect(screen.queryByText(L.route.note)).not.toBeInTheDocument();
    // Hai thùng cùng cỡ trong chuyến → đọc trong dòng của LPN-1
    const row = within(putAway.closest("li") as HTMLElement);
    expect(await row.findByText(E.cartonVolume("0,036"))).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: E.binLabel("LPN-1") })).toHaveTextContent(
      E.optionLabel("BIN-1", "0,85"),
    );
    await user.click(putAway);
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]?.[1]).toEqual({ locationCode: "BIN-1", lpn: "LPN-1" });
  });

  it("cất vào bin kho khác → lỗi của bin trên đúng dòng, nút đổi thành Thử lại; không đánh dấu Đã cất", async () => {
    const user = userEvent.setup();
    setup("WAREHOUSE_STAFF", GOING, {
      "/putaway-trips/trip-1/placements": () => {
        throw apiError(409, "MOVE_ACROSS_WAREHOUSES");
      },
    });
    renderScreen(inTab(<MyTripPage />), "WAREHOUSE_STAFF");
    await user.click(await screen.findByRole("button", { name: E.putAwayOf("LPN-1") }));
    expect(
      await screen.findByText(PUTAWAY_ERROR_MESSAGES.MOVE_ACROSS_WAREHOUSES),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(PUTAWAY_TRIP_ERROR_MESSAGES.MOVE_ACROSS_WAREHOUSES),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: E.putAwayOf("LPN-1") })).toHaveTextContent(E.retry);
  });

  it("thùng không có ô kệ hợp lệ nào → báo rõ, khoá Cất hàng", async () => {
    setup(
      "WAREHOUSE_STAFF",
      trip({
        ...GOING,
        cartons: [...GOING.cartons, tripCarton({ putawayTaskId: "t-3", lpn: "LPN-3" })],
      }),
      {},
      [
        ...BIN_OPTIONS,
        {
          putawayTaskId: "t-3",
          lpn: "LPN-3",
          assignedLocationCode: null,
          cartonVolumeM3: 0.036,
          options: [],
        },
      ],
    );
    renderScreen(inTab(<MyTripPage />), "WAREHOUSE_STAFF");
    expect(await screen.findByText(E.noBin)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: E.putAwayOf("LPN-3") })).toBeDisabled();
  });

  it("thùng vắng trong /bin-options (BE bỏ thùng vừa cất trước khi chuyến tải lại) → không báo nhầm 'không có ô kệ'", async () => {
    setup(
      "WAREHOUSE_STAFF",
      trip({
        ...GOING,
        cartons: [...GOING.cartons, tripCarton({ putawayTaskId: "t-3", lpn: "LPN-3" })],
      }),
    );
    renderScreen(inTab(<MyTripPage />), "WAREHOUSE_STAFF");
    expect(await screen.findByRole("button", { name: E.putAwayOf("LPN-3") })).toBeDisabled();
    expect(screen.queryByText(E.noBin)).not.toBeInTheDocument();
  });

  it("đóng chuyến cần xác nhận (thùng còn trên xe trả về hàng chờ)", async () => {
    const user = userEvent.setup();
    const { post } = setup("WAREHOUSE_STAFF", GOING, {
      "/putaway-trips/trip-1/closure": () => ({ ...GOING, status: "CLOSED" }),
    });
    renderScreen(inTab(<MyTripPage />), "WAREHOUSE_STAFF");
    await user.click(await screen.findByRole("button", { name: L.close.action }));
    expect(screen.getByText(L.close.description(2))).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("đóng chuyến của mình xong → về danh sách Cất hàng của kho (không ở lại chuyến đã đóng)", async () => {
    const user = userEvent.setup();
    const { post } = setup("WAREHOUSE_STAFF", GOING, {
      "/putaway-trips/trip-1/closure": () => ({ ...GOING, status: "CLOSED" }),
    });
    renderScreen(inTab(<MyTripPage />), "WAREHOUSE_STAFF");
    await user.click(await screen.findByRole("button", { name: L.close.action }));
    const confirm = screen.getAllByRole("button", { name: L.close.action }).at(-1);
    if (!confirm) throw new Error("không thấy nút xác nhận đóng chuyến");
    await user.click(confirm);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin/warehouse-map/HCM/putaway"));
    expect(post.mock.calls.map(([url]) => url)).toContain("/putaway-trips/trip-1/closure");
  });

  it("vai trò không có quyền chuyến → báo không có quyền", async () => {
    setup("QC_STAFF", null);
    renderScreen(inTab(<MyTripPage />), "QC_STAFF");
    expect(await screen.findByText(PERMISSION_UI.deniedTitle)).toBeInTheDocument();
  });
});

describe("bản đồ lộ trình trang ghép vào (docs 05 §4.5 bước 14)", () => {
  const routeMap = (t: PutawayTrip) => ({
    map: <p>{`MAP ${t.warehouseId} ${t.stops.length}`}</p>,
    legend: <span>LEGEND</span>,
  });

  it("IN_PROGRESS → bản đồ nằm trong mục Sơ đồ kho (không còn Lộ trình), nhận đúng chuyến", async () => {
    setup("WAREHOUSE_STAFF", GOING);
    renderScreen(inTab(<MyTripPage routeMap={routeMap} />), "WAREHOUSE_STAFF");
    expect(await screen.findByText("MAP wh-1 1")).toBeVisible();
    expect(screen.getByRole("heading", { name: E.mapTitle })).toBeInTheDocument();
    // Chú thích lộ trình nằm trên thanh tiêu đề "Sơ đồ kho"
    expect(screen.getByText("LEGEND")).toBeVisible();
    expect(screen.queryByRole("heading", { name: L.route.title })).not.toBeInTheDocument();
  });

  it("LOADING (chưa gán bin, chưa có lộ trình) → không có bản đồ", async () => {
    setup("WAREHOUSE_STAFF", trip({ cartons: [tripCarton()] }));
    renderScreen(inTab(<MyTripPage routeMap={routeMap} />), "WAREHOUSE_STAFF");
    expect(await screen.findByText("LPN-1")).toBeVisible();
    expect(screen.queryByText(/^MAP /)).not.toBeInTheDocument();
    // Đầu trang có Huỷ chuyến (không còn nằm ở thẻ thao tác cạnh nút Bắt đầu đi cất)
    expect(screen.getByRole("button", { name: L.close.loadingAction })).toBeInTheDocument();
  });
});

describe("TripPage — chuyến theo id", () => {
  it("quản lý kho xem chuyến người khác → chỉ có Đóng chuyến hộ", async () => {
    setup("WAREHOUSE_MANAGER", { ...GOING, operatorId: "someone" });
    renderScreen(inTab(<TripPage tripId="trip-1" />), "WAREHOUSE_MANAGER");
    expect(await screen.findByRole("button", { name: L.close.force })).toBeInTheDocument();
    expect(screen.queryByLabelText(L.place.bin)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: E.putAwayOf("LPN-1") })).not.toBeInTheDocument();
  });

  it("nhân viên kho xem chuyến người khác → chỉ xem", async () => {
    setup("WAREHOUSE_STAFF", { ...GOING, operatorId: "someone" });
    renderScreen(inTab(<TripPage tripId="trip-1" />), "WAREHOUSE_STAFF");
    expect(await screen.findByText(L.notMine)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.close.force })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: E.putAwayOf("LPN-1") })).not.toBeInTheDocument();
  });

  it("issue #286: chuyến kèm warehouseCode → link sang kho đó, không tải danh mục kho", async () => {
    const { get } = setup("WAREHOUSE_STAFF", {
      ...GOING,
      warehouseId: "wh-1",
      warehouseCode: "HCM",
      warehouseName: "Kho Hồ Chí Minh",
    });
    renderScreen(inTab(<MyTripPage />, BD), "WAREHOUSE_STAFF");
    expect(await screen.findByText("Bạn đang có chuyến mở ở kho HCM")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: L.elsewhere.open })).toHaveAttribute(
      "href",
      "/admin/warehouse-map/HCM/putaway/trip",
    );
    expect(get.mock.calls.some(([url]) => url === "/warehouses")).toBe(false);
  });

  it("chuyến theo id thuộc kho khác kho của tab → báo, không render chuyến", async () => {
    setup("WAREHOUSE_MANAGER", { ...GOING, operatorId: "someone" });
    renderScreen(inTab(<TripPage tripId="trip-1" />, BD), "WAREHOUSE_MANAGER");
    expect(await screen.findByText("Chuyến này thuộc kho HCM")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.close.force })).not.toBeInTheDocument();
  });

  it("kho của chuyến không có trong danh mục → vẫn báo, dẫn về bước chọn kho (không để màn trống)", async () => {
    setup("WAREHOUSE_MANAGER", { ...GOING, warehouseId: "wh-gone", operatorId: "someone" });
    renderScreen(inTab(<TripPage tripId="trip-1" />, BD), "WAREHOUSE_MANAGER");
    expect(await screen.findByText(L.elsewhere.otherUnknown)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: UI_LABELS.warehouseMap.workspace.backToChooser }),
    ).toHaveAttribute("href", "/admin/warehouse-map");
  });

  it("danh mục kho lỗi khi chuyến ở kho khác → báo lỗi kèm Thử lại (không để màn trống)", async () => {
    mockApi("WAREHOUSE_STAFF", {
      get: {
        "/putaway-trips/current": () => ({ ...GOING, warehouseId: "wh-1" }),
        "/warehouses": () => {
          throw apiError(500, "INTERNAL_ERROR");
        },
      },
    });
    renderScreen(inTab(<MyTripPage />, BD), "WAREHOUSE_STAFF");
    expect(
      await screen.findByRole("button", { name: new RegExp(UI_LABELS.common.retry) }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(L.place.bin)).not.toBeInTheDocument();
  });

  it("chuyến đã đóng → không nút ghi nào, có đường về danh sách", async () => {
    setup(
      "WAREHOUSE_MANAGER",
      trip({ status: "CLOSED", cartons: [tripCarton({ status: "RETURNED" })] }),
    );
    renderScreen(inTab(<TripPage tripId="trip-1" />), "WAREHOUSE_MANAGER");
    expect(await screen.findByText(L.ended.CLOSED)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: new RegExp(L.close.force) }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: L.ended.backToList })).toHaveAttribute(
      "href",
      "/admin/warehouse-map/HCM/putaway",
    );
  });
});
