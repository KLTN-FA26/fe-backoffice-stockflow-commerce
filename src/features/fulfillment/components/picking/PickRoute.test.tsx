import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PICK_LINE_LABELS } from "@/constants";

import { LPN_1, PICK_LINE_2, apiPickLines } from "../../__fixtures__/pick-lines";
import { TASK_PATH, renderPickingDetail, routeOf } from "../../__fixtures__/picking-detail";
import { IDENTITIES } from "../../__fixtures__/render";
import { apiTask, apiTaskLines } from "../../__fixtures__/task";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const R = PICK_LINE_LABELS.route;
const ROUTE_PATH = `${TASK_PATH}/route`;
const picking = () => apiTask({ pickStatus: "PICKING" });
const routeList = async () =>
  (await screen.findByRole("heading", { name: R.title })).closest("section") as HTMLElement;
const routeCalls = (get: { mock: { calls: unknown[][] } }) =>
  get.mock.calls.filter(([url]) => url === ROUTE_PATH).length;

describe("Lộ trình lấy hàng (docs 07 §1, BR-03.3, C17)", () => {
  it("điểm dừng nhiều thùng hiện đúng số thùng; điểm đầu là 'Đi tới tiếp theo'", async () => {
    // Dòng 2 cùng bin với dòng 1 → một điểm dừng, 2 thùng
    const lines = apiPickLines().map((l) =>
      l.lineId === PICK_LINE_2 ? { ...l, locationCode: "HN-A01-01-01-A" } : l,
    );
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), { lines });
    const section = await routeList();
    const first = await within(section).findByRole("button", {
      name: `${R.stop(1)} — HN-A01-01-01-A`,
    });
    expect(first).toHaveTextContent(R.cartons(2));
    expect(first).toHaveTextContent(R.next);
    const second = within(section).getByRole("button", { name: `${R.stop(2)} — HN-A02-02-01-B` });
    expect(second).toHaveTextContent(R.cartons(1));
    expect(second).not.toHaveTextContent(R.next);
  });

  it("vị trí chưa có trên bản đồ nằm cuối, có nhãn 'Chưa có trên bản đồ'", async () => {
    const route = () => {
      const stops = routeOf(apiPickLines());
      return stops.map((s, i) => (i === stops.length - 1 ? { ...s, x: null, y: null } : s));
    };
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), { route });
    const section = await routeList();
    const buttons = await within(section).findAllByRole("button");
    expect(buttons.at(-1)).toHaveTextContent(R.noMap);
    expect(buttons[0]).not.toHaveTextContent(R.noMap);
  });

  it("điểm cùng điểm đứng với điểm trước (gộp chấm trên bản đồ) vẫn không bị ghi 'Chưa có trên bản đồ'", async () => {
    const route = () => routeOf(apiPickLines()).map((s) => ({ ...s, x: 3, y: 1 }));
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), { route });
    const section = await routeList();
    const buttons = await within(section).findAllByRole("button");
    expect(buttons.length).toBeGreaterThan(1);
    for (const button of buttons) expect(button).not.toHaveTextContent(R.noMap);
  });

  it("danh sách rỗng → 'Không còn điểm dừng', không báo lỗi", async () => {
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), { route: () => [] });
    const section = await routeList();
    expect(await within(section).findByText(R.empty)).toBeInTheDocument();
    expect(within(section).queryByText(R.loadError)).toBeNull();
  });

  it("bấm một điểm dừng → làm nổi các dòng của nó trong bảng dòng", async () => {
    const user = userEvent.setup();
    renderPickingDetail(IDENTITIES.warehouseStaff, picking());
    const section = await routeList();
    await user.click(
      await within(section).findByRole("button", { name: `${R.stop(2)} — HN-A01-01-02-A` }),
    );
    const table = screen.getByRole("table", { name: PICK_LINE_LABELS.sectionTitle });
    const flagged = within(table)
      .getAllByRole("row")
      .filter((row) => row.dataset.highlighted === "true");
    expect(flagged.map((row) => row.id)).toEqual([`pick-line-${PICK_LINE_2}`]);
  });

  it("sau khi xác nhận một dòng, lộ trình được gọi lại (tính lại từ chỗ đang đứng)", async () => {
    const user = userEvent.setup();
    const { get } = renderPickingDetail(IDENTITIES.warehouseStaff, picking());
    await routeList();
    await waitFor(() => expect(routeCalls(get)).toBe(1));
    await user.type(screen.getByLabelText(PICK_LINE_LABELS.scanLocation), "HN-A01-01-01-A{Enter}");
    await user.type(await screen.findByLabelText(PICK_LINE_LABELS.scanLpn), `${LPN_1}{Enter}`);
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
