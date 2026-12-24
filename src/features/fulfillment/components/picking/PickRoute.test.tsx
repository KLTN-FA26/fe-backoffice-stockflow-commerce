import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PICK_LINE_LABELS } from "@/constants";

import {
  LPN_1,
  LPN_2,
  PICK_LINE_2,
  PICK_LINE_3,
  apiPickLines,
} from "../../__fixtures__/pick-lines";
import {
  TASK_PATH,
  WALK_ALL,
  openStop,
  renderPickingDetail,
  routeOf,
  scanWalkLpn,
} from "../../__fixtures__/picking-detail";
import { IDENTITIES } from "../../__fixtures__/render";
import { apiTask, apiTaskLines } from "../../__fixtures__/task";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const R = PICK_LINE_LABELS.route;
const ROUTE_PATH = `${TASK_PATH}/route`;
const picking = () => apiTask({ pickStatus: "PICKING" });
const routeList = async () =>
  (await screen.findByRole("heading", { name: R.title })).closest("section") as HTMLElement;
/** Nút điểm dừng trong danh sách lộ trình (chờ tải xong) — khối còn nút "Chọn lại thùng". */
const stopButtons = async (section: HTMLElement) => {
  await within(section).findByRole("button", { name: new RegExp(`^${R.stop(1)} — `) });
  return within(section).getAllByRole("button", { name: /^Điểm dừng \d+ — / });
};
const routeCalls = (get: { mock: { calls: unknown[][] } }) =>
  get.mock.calls.filter(([url]) => url === ROUTE_PATH).length;

describe("Lộ trình lấy hàng (docs 07 §1, BR-03.3, C17)", () => {
  it("điểm dừng nhiều thùng hiện đúng số thùng; điểm đầu là 'Đi tới tiếp theo'", async () => {
    // Dòng 2 cùng bin với dòng 1 → một điểm dừng, 2 thùng
    const lines = apiPickLines().map((l) =>
      l.lineId === PICK_LINE_2 ? { ...l, locationCode: "HN-A01-01-01-A" } : l,
    );
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), { lines, searchParams: WALK_ALL });
    const section = await routeList();
    const first = await within(section).findByRole("button", {
      name: `${R.stop(1)} — HN-A01-01-01-A`,
    });
    expect(first).toHaveTextContent(R.cartons(2));
    expect(first).toHaveTextContent(R.next);
    const second = within(section).getByRole("button", { name: `${R.stop(2)} — HN-A02-02-01-B` });
    expect(second).toHaveTextContent(R.cartons(1));
    expect(second).not.toHaveTextContent(R.next);
    // Không có bản đồ thì danh sách đã đủ, không thêm dòng "Tới …"
    expect(section).not.toHaveTextContent(R.goTo("HN-A01-01-01-A", 2));
  });

  it("có bản đồ → một dòng trên bản đồ: tới ô kệ nào, mấy thùng, mã các thùng cần lấy ở đó", async () => {
    const lines = apiPickLines().map((l) =>
      l.lineId === PICK_LINE_2 ? { ...l, locationCode: "HN-A01-01-01-A" } : l,
    );
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), {
      lines,
      searchParams: WALK_ALL,
      routeMap: () => <div role="img" aria-label="Bản đồ" />,
    });
    const section = await routeList();
    await within(section).findByRole("img", { name: "Bản đồ" });
    expect(section).toHaveTextContent(`${R.goTo("HN-A01-01-01-A", 2)}${LPN_1}, ${LPN_2}`);
  });

  it("vị trí chưa có trên bản đồ nằm cuối, có nhãn 'Chưa có trên bản đồ'", async () => {
    const route = () => {
      const stops = routeOf(apiPickLines());
      return stops.map((s, i) => (i === stops.length - 1 ? { ...s, x: null, y: null } : s));
    };
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), { route, searchParams: WALK_ALL });
    const section = await routeList();
    const buttons = await stopButtons(section);
    expect(buttons.at(-1)).toHaveTextContent(R.noMap);
    expect(buttons[0]).not.toHaveTextContent(R.noMap);
  });

  it("điểm cùng điểm đứng với điểm trước (gộp chấm trên bản đồ) vẫn không bị ghi 'Chưa có trên bản đồ'", async () => {
    const route = () => routeOf(apiPickLines()).map((s) => ({ ...s, x: 3, y: 1 }));
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), { route, searchParams: WALK_ALL });
    const section = await routeList();
    const buttons = await stopButtons(section);
    expect(buttons.length).toBeGreaterThan(1);
    for (const button of buttons) expect(button).not.toHaveTextContent(R.noMap);
  });

  it("lượt hết điểm dừng → 'Lượt này đã lấy xong' + Chọn lượt tiếp về bảng chọn thùng, không báo lỗi", async () => {
    const user = userEvent.setup();
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), {
      route: () => [],
      searchParams: WALK_ALL,
    });
    const section = await routeList();
    expect(await within(section).findByText(R.walkDone)).toBeInTheDocument();
    expect(within(section).queryByText(R.loadError)).toBeNull();
    await user.click(within(section).getByRole("button", { name: R.nextWalk }));
    expect(
      await screen.findByRole("button", { name: PICK_LINE_LABELS.startPick(0) }),
    ).toBeInTheDocument();
  });

  it("bấm một điểm dừng → mở hộp quét của thùng ở bin đó", async () => {
    const user = userEvent.setup();
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), { searchParams: WALK_ALL });
    const dialog = await openStop(user, "HN-A01-01-02-A");
    expect(within(dialog).getByText(PICK_LINE_LABELS.confirmTitle(2))).toBeInTheDocument();
  });

  it("lượt chọn thùng (URL `walk`) → GET route gửi lineIds của các thùng đã chọn (BE #579)", async () => {
    let params: unknown;
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), {
      searchParams: `?walk=${PICK_LINE_2},${PICK_LINE_3}`,
      route: (sent) => {
        params = sent;
        return routeOf(apiPickLines());
      },
    });
    await routeList();
    await waitFor(() =>
      expect(params).toEqual({ lineIds: `${PICK_LINE_2},${PICK_LINE_3}`, cartons: undefined }),
    );
  });

  it("lượt n thùng gần nhất (URL `cartons`) → GET route gửi cartons, không lineIds", async () => {
    let params: unknown;
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), {
      searchParams: "?cartons=2",
      route: (sent) => {
        params = sent;
        return routeOf(apiPickLines());
      },
    });
    await routeList();
    await waitFor(() => expect(params).toEqual({ lineIds: undefined, cartons: 2 }));
  });

  it("sau khi xác nhận một dòng, lộ trình được gọi lại (tính lại từ chỗ đang đứng)", async () => {
    const user = userEvent.setup();
    const { get } = renderPickingDetail(IDENTITIES.warehouseStaff, picking(), {
      searchParams: WALK_ALL,
    });
    await routeList();
    await waitFor(() => expect(routeCalls(get)).toBe(1));
    await scanWalkLpn(user, LPN_1);
    await waitFor(() => expect(routeCalls(get)).toBeGreaterThan(1));
    // Dòng 1 đã lấy → điểm dừng của nó rời lộ trình
    const section = await routeList();
    await waitFor(() =>
      expect(
        within(section).queryByRole("button", { name: `${R.stop(1)} — HN-A01-01-01-A` }),
      ).toBeNull(),
    );
  });

  it("task đang lấy nhưng chưa lập dòng → không có khối lộ trình (không báo 'hết điểm dừng'), không gọi API", async () => {
    const { get } = renderPickingDetail(
      IDENTITIES.warehouseStaff,
      apiTask({ pickStatus: "PICKING", lines: apiTaskLines }),
      { lines: [] },
    );
    expect(await screen.findByText(PICK_LINE_LABELS.linesNotPlanned)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: R.title })).toBeNull();
    expect(screen.queryByText(R.empty)).toBeNull();
    expect(routeCalls(get)).toBe(0);
  });

  it("task chưa bắt đầu lấy → không có khối lộ trình, không gọi API", async () => {
    const { get } = renderPickingDetail(IDENTITIES.warehouseStaff, apiTask());
    expect(await screen.findByText(PICK_LINE_LABELS.sectionTitle)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: R.title })).toBeNull();
    expect(routeCalls(get)).toBe(0);
  });
});
