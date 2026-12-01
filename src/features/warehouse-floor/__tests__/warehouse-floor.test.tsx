import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { WAREHOUSE_FLOOR_LABELS as L } from "@/constants/warehouse-floor";

import { renderWithProviders } from "@/test/render";

import { parseWarehouseFloor } from "../api";
import { FloorGroups } from "../components/FloorGroups";
import { dueState, resolveWarehouseId } from "../selectors";

const BUSINESS_DATE = "2026-12-01";

const pick = (n: number, windowEnd: string, extra: object = {}) => ({
  taskId: `t${n}`,
  taskNumber: `PK-${n}`,
  orderNumber: `SO-${n}`,
  status: "PENDING",
  cartons: 12,
  pickedCartons: 0,
  shortCartons: 0,
  windowStart: "2026-11-28",
  windowEnd,
  orderStatus: "PICKING",
  ...extra,
});

function floorWith(extra: object) {
  return parseWarehouseFloor({
    generatedAt: "2026-12-01T02:15:00Z",
    businessDate: BUSINESS_DATE,
    warehouse: { id: "w1", code: "HCM", name: "Kho Hồ Chí Minh" },
    failedSections: [],
    ...extra,
  });
}

describe("dueState — so theo businessDate của BE (#364)", () => {
  it("windowEnd < businessDate → trễ, bằng → đến hạn, sau → không", () => {
    expect(dueState("2026-11-30", BUSINESS_DATE)).toBe("late");
    expect(dueState(BUSINESS_DATE, BUSINESS_DATE)).toBe("today");
    expect(dueState("2026-12-02", BUSINESS_DATE)).toBeNull();
    expect(dueState(undefined, BUSINESS_DATE)).toBeNull();
  });
});

describe("resolveWarehouseId", () => {
  it("giữ lựa chọn đã lưu khi còn hợp lệ, không thì kho đầu tiên", () => {
    const options = [{ id: "a" }, { id: "b" }];
    expect(resolveWarehouseId(options, "b")).toBe("b");
    expect(resolveWarehouseId(options, "gone")).toBe("a");
    expect(resolveWarehouseId([], "b")).toBeNull();
  });
});

describe("parseWarehouseFloor", () => {
  it("thẻ sai hình dạng → vào failedSections, các thẻ khác vẫn có", () => {
    const floor = floorWith({
      putBacks: { count: "x" },
      packingQueue: { count: 0, severity: "INFO", urgent: 0, items: [] },
    });
    expect(floor.failedSections).toContain("putBacks");
    expect(floor.putBacks).toBeUndefined();
    expect(floor.packingQueue?.count).toBe(0);
  });

  it("khung ngoài sai → lỗi hợp đồng", () => {
    expect(() => parseWarehouseFloor({ businessDate: BUSINESS_DATE })).toThrow(
      "Dữ liệu trả về không đúng định dạng",
    );
  });
});

describe("FloorGroups", () => {
  it("thẻ vắng mặt bị ẩn, không hiện 0", () => {
    renderWithProviders(
      <FloorGroups
        floor={floorWith({
          packingQueue: { count: 0, severity: "INFO", urgent: 0, items: [] },
        })}
      />,
    );
    expect(
      screen.getByRole("button", { name: new RegExp(L.sections.packingQueue) }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: new RegExp(L.sections.putawayWaiting) }),
    ).toBeNull();
    expect(screen.queryByRole("region", { name: L.sections.myPickTasks })).toBeNull();
    expect(screen.queryByRole("region", { name: L.groups.mine })).toBeNull();
  });

  it("thẻ trong failedSections hiện lỗi nhỏ, thẻ khác vẫn hiện", async () => {
    renderWithProviders(
      <FloorGroups
        floor={floorWith({
          failedSections: ["putBacks"],
          packingQueue: { count: 0, severity: "INFO", urgent: 0, items: [] },
        })}
      />,
    );
    const tab = screen.getByRole("button", { name: new RegExp(L.sections.putBacks) });
    expect(within(tab).getByLabelText(L.sectionFailed)).toBeInTheDocument();
    await userEvent.click(tab);
    expect(tab).toHaveAttribute("aria-pressed", "true");
    expect(
      within(screen.getByRole("region", { name: L.sections.putBacks })).getByText(L.sectionFailed),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: new RegExp(L.sections.packingQueue) }),
    ).toBeInTheDocument();
  });

  it("việc tiếp theo: lượt cất dở thắng task lấy hàng; không có gì thì báo rảnh", () => {
    const { unmount } = renderWithProviders(
      <FloorGroups
        floor={floorWith({
          myPutawayTrip: {
            tripId: "trip1",
            status: "IN_PROGRESS",
            cartons: 8,
            onCart: 3,
            placed: 5,
            nextStop: { sequence: 3, locationCode: "HCM-A-02-03", lpns: ["LPN1"] },
          },
          myPickTasks: { count: 1, severity: "WARN", urgent: 0, items: [pick(1, "2026-12-05")] },
        })}
      />,
    );
    const hero = screen.getByRole("region", { name: L.next.title });
    expect(within(hero).getByText("HCM-A-02-03")).toBeInTheDocument();
    expect(within(hero).getByRole("link", { name: L.next.resumeTrip })).toBeInTheDocument();
    unmount();
    renderWithProviders(<FloorGroups floor={floorWith({})} />);
    expect(screen.getByText(L.next.idle)).toBeInTheDocument();
  });

  it("tô đỏ đúng dòng urgent (trễ / đến hạn theo businessDate); đơn tạm giữ hiện lý do", () => {
    renderWithProviders(
      <FloorGroups
        floor={floorWith({
          myPickTasks: {
            count: 3,
            severity: "CRITICAL",
            urgent: 2,
            items: [
              pick(1, "2026-11-30"),
              pick(2, BUSINESS_DATE),
              pick(3, "2026-12-03", { orderStatus: "ON_HOLD", holdReason: "INVENTORY" }),
            ],
          },
        })}
      />,
    );
    const rows = within(screen.getByRole("region", { name: L.sections.myPickTasks })).getAllByRole(
      "listitem",
    );
    expect(rows.map((row) => row.dataset.urgent ?? null)).toEqual(["true", "true", null]);
    expect(within(rows[0]).getByText(L.due.late)).toBeInTheDocument();
    expect(within(rows[1]).getByText(L.due.today)).toBeInTheDocument();
    expect(within(rows[2]).getByText(/Đơn đang tạm giữ: Thiếu hàng/)).toBeInTheDocument();
  });

  it("kiểm mù: không có số sổ sách, chỉ tiến độ đếm của mình", () => {
    renderWithProviders(
      <FloorGroups
        floor={floorWith({
          myCycleCounts: {
            count: 1,
            severity: "WARN",
            urgent: 0,
            items: [
              {
                countId: "c1",
                countNumber: "CC-1",
                status: "PLANNED",
                blind: true,
                cartons: 40,
                countedCartons: 3,
              },
            ],
          },
        })}
      />,
    );
    expect(screen.getByText(new RegExp(L.count.blind))).toBeInTheDocument();
    expect(screen.getByText(/Đã đếm 3\/40 thùng/)).toBeInTheDocument();
  });

  it("nhà sản xuất trễ: ghi ngày hẹn xong (mốc trễ), không chỉ ngày cần hàng ở tương lai", () => {
    renderWithProviders(
      <FloorGroups
        floor={floorWith({
          incomingProduction: {
            count: 1,
            severity: "CRITICAL",
            urgent: 1,
            items: [
              {
                productionOrderId: "p1",
                code: "PRD-1",
                status: "IN_PRODUCTION",
                needByDate: "2026-12-09",
                expectedCompletionDate: "2026-11-22",
                reason: "PRODUCER_OVERDUE",
                daysLate: 9,
              },
            ],
          },
        })}
      />,
    );
    const card = screen.getByRole("region", { name: L.sections.incomingProduction });
    expect(within(card).getByText(/Nhà sản xuất hẹn xong 22\/11/)).toBeInTheDocument();
    expect(within(card).getByRole("listitem").dataset.urgent).toBe("true");
  });
});
