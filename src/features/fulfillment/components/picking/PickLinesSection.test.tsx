import { useState } from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PICK_LINE_LABELS as L, PUT_BACK_LABELS } from "@/constants";

import { PICK_LINE_1, PICK_LINE_2, PICK_LINE_3, apiPickLines } from "../../__fixtures__/pick-lines";
import { renderFulfillmentScreen } from "../../__fixtures__/render";
import { apiTask, apiTaskLines } from "../../__fixtures__/task";
import { toFulfillmentTask } from "../../api";
import { toPickLine } from "../../pick-line-api";
import { PickLinesSection } from "./PickLinesSection";

import type { PickLine } from "../../types";

const task = (pickStatus: "PENDING" | "PICKING" | "CANCELLED") =>
  toFulfillmentTask({ ...apiTask({ pickStatus }), lines: apiTaskLines });
const lines = (statuses: PickLine["status"][]) =>
  apiPickLines()
    .map(toPickLine)
    .map((line, index) => ({ ...line, status: statuses[index] ?? line.status }));

type SectionProps = React.ComponentProps<typeof PickLinesSection>;

/** Giữ lựa chọn trong state như `PickingWorkArea` — số trên nút "Bắt đầu lấy" đổi theo ô tick. */
function Harness(props: Partial<SectionProps>) {
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  return (
    <PickLinesSection
      task={task("PICKING")}
      lines={lines(["Picked", "Open", "Open"])}
      isPending={false}
      error={null}
      onRetry={() => {}}
      canSelect
      selectedIds={selectedIds}
      onSelectionChange={setSelectedIds}
      {...props}
    />
  );
}

function renderSection(props: Partial<SectionProps> = {}) {
  const onStart = vi.fn();
  renderFulfillmentScreen(<Harness onStart={onStart} {...props} />);
  return { onStart };
}

/** Ô tick của một dòng — DataTable gắn nhãn theo khoá dòng (lineId). */
const rowCheckbox = (lineId: string) => screen.getByRole("checkbox", { name: `Chọn ${lineId}` });

describe("PickLinesSection — bảng dòng lấy hàng theo lộ trình", () => {
  it("bảng theo lộ trình, tiến độ x/y; không có cột SL/thùng, SL đã lấy (mỗi dòng một thùng)", () => {
    renderSection();
    expect(screen.getByText(L.progress(1, 3))).toBeInTheDocument();
    const table = screen.getByRole("table", { name: L.sectionTitle });
    expect(within(table).getByText("Đã lấy")).toBeInTheDocument();
    expect(within(table).getAllByText("Chờ lấy")).toHaveLength(2);
    expect(within(table).queryByRole("columnheader", { name: L.column.allocated })).toBeNull();
    expect(within(table).queryByRole("columnheader", { name: L.column.picked })).toBeNull();
    // Chưa có dòng thiếu → không có cột SL thiếu
    expect(within(table).queryByRole("columnheader", { name: L.shortColumn })).toBeNull();
  });

  it("có dòng báo thiếu → thêm cột SL thiếu (số căn phải)", () => {
    const withShort = lines(["Picked", "Short", "Open"]).map((line) =>
      line.lineId === PICK_LINE_2 ? { ...line, shortQty: 2 } : line,
    );
    renderSection({ lines: withShort });
    const table = screen.getByRole("table", { name: L.sectionTitle });
    expect(within(table).getByRole("columnheader", { name: L.shortColumn })).toBeInTheDocument();
    // Dòng chờ lấy lên đầu → thứ tự: Open, Picked, Short (hàng 0 là header)
    const shortRow = within(table).getAllByRole("row")[3] as HTMLElement;
    expect(within(shortRow).getByText("Thiếu")).toBeInTheDocument();
  });

  it("mặc định dòng chờ lấy lên đầu, các dòng khác giữ thứ tự lộ trình", () => {
    renderSection({ lines: lines(["Picked", "Short", "Open"]) });
    const table = screen.getByRole("table", { name: L.sectionTitle });
    const [first] = within(table).getAllByRole("row").slice(1);
    expect(within(first as HTMLElement).getByText("Chờ lấy")).toBeInTheDocument();
  });

  it("dòng huỷ (thiếu đã phân bổ lại) không tính vào tổng tiến độ", () => {
    renderSection({ lines: lines(["Picked", "Cancelled", "Open"]) });
    expect(screen.getByText(L.progress(1, 2))).toBeInTheDocument();
  });

  it("ô tick chỉ bấm được ở dòng chờ lấy; tick → nút 'Bắt đầu lấy n thùng' gửi đúng thùng", async () => {
    const user = userEvent.setup();
    const { onStart } = renderSection();
    expect(rowCheckbox(PICK_LINE_1)).toBeDisabled();
    await user.click(rowCheckbox(PICK_LINE_3));
    await user.click(screen.getByRole("button", { name: L.startPick(1) }));
    expect(onStart).toHaveBeenCalledWith({ lineIds: [PICK_LINE_3], cartons: null });
  });

  it("không tick, không nhập số → 'Bắt đầu lấy tất cả' (lượt đi mọi thùng chờ lấy)", async () => {
    const user = userEvent.setup();
    const { onStart } = renderSection();
    await user.click(screen.getByRole("button", { name: L.startPick(0) }));
    expect(onStart).toHaveBeenCalledWith({ lineIds: [], cartons: null });
  });

  it("nhập số thùng gần nhất → gửi cartons (BE #579)", async () => {
    const user = userEvent.setup();
    const { onStart } = renderSection();
    await user.type(screen.getByRole("spinbutton", { name: new RegExp(L.cartonsInput) }), "2");
    await user.click(screen.getByRole("button", { name: L.startPick(2) }));
    expect(onStart).toHaveBeenCalledWith({ lineIds: [], cartons: 2 });
  });

  it("không xác nhận được (không phải người được gán) → không có ô tick, không có nút Bắt đầu lấy", () => {
    renderSection({ canSelect: false });
    expect(screen.queryByRole("checkbox", { name: `Chọn ${PICK_LINE_2}` })).toBeNull();
    expect(screen.queryByRole("button", { name: L.startPick(0) })).toBeNull();
  });

  it("không còn ghi chú 'dòng in không lấy từ kệ' (docs 07 BR-06: mọi dòng lấy từ bin)", () => {
    renderSection();
    expect(screen.queryByText(/dòng in theo thiết kế không lấy từ kệ/)).toBeNull();
    expect(screen.queryByText(/không lấy từ kệ/)).toBeNull();
  });

  it("dòng Staged hiện khu chờ xuất mà thùng đang đứng; dòng Short hiện lý do", () => {
    const rows = lines(["Staged", "Short", "Open"]).map((line, index) =>
      index === 0
        ? { ...line, pickedQty: 3, stagedLocationCode: "HN-STAGE-01" }
        : index === 1
          ? { ...line, shortQty: 2, shortReason: "DAMAGED" as const }
          : line,
    );
    renderSection({ lines: rows, task: task("PICKING") });
    expect(screen.getByText(L.stagedAt("HN-STAGE-01"))).toBeInTheDocument();
    expect(screen.getByText(L.shortReasons.DAMAGED)).toBeInTheDocument();
    // Thùng đã về khu chờ xuất tính là đã lấy
    expect(screen.getByText(L.progress(1, 3))).toBeInTheDocument();
  });

  it("cột LPN hiện mã thùng của từng dòng", () => {
    renderSection();
    const table = screen.getByRole("table", { name: L.sectionTitle });
    expect(within(table).getByRole("columnheader", { name: L.column.lpn })).toBeInTheDocument();
    expect(within(table).getByText("LPN0000000001")).toBeInTheDocument();
  });

  it("task Pending chưa có dòng → báo sẽ lập khi bắt đầu lấy hàng", () => {
    renderSection({ task: task("PENDING"), lines: [] });
    expect(screen.getByText(L.notPlanned)).toBeInTheDocument();
  });

  it("task đang lấy mà không có dòng (đơn không còn dòng hàng sẵn) → câu chưa có dòng lấy hàng nào", () => {
    const noLines = toFulfillmentTask({
      ...apiTask({ pickStatus: "PICKING" }),
      lines: apiTaskLines.filter((line) => line.printLine),
    });
    renderSection({ task: noLines, lines: [] });
    expect(screen.getByText(L.noLines)).toBeInTheDocument();
  });

  it("task huỷ còn dòng đã lấy hoặc đang ở khu chờ xuất → báo chờ trả về kệ", () => {
    renderSection({
      task: task("CANCELLED"),
      lines: lines(["Picked", "Staged", "Cancelled"]),
      canOpenPutBacks: true,
    });
    expect(screen.getByText(L.awaitingPutBack(2))).toBeInTheDocument();
    // Nối sang hàng đợi trả về kệ của cùng kho trong tab
    expect(screen.getByRole("link", { name: PUT_BACK_LABELS.openQueue })).toHaveAttribute(
      "href",
      "/admin/warehouse-map/HCM/put-backs",
    );
  });

  it("không có quyền xem hàng đợi trả về kệ → chỉ có câu báo, không có link", () => {
    renderSection({ task: task("CANCELLED"), lines: lines(["Picked", "Cancelled", "Cancelled"]) });
    expect(screen.getByText(L.awaitingPutBack(1))).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: PUT_BACK_LABELS.openQueue })).toBeNull();
  });

  it("dòng đã trả về kệ → hiện SL và bin đã trả (có thể khác bin lấy ra)", () => {
    const returned = lines(["Put Back", "Cancelled", "Cancelled"]).map((line, index) =>
      index === 0
        ? { ...line, pickedQty: 3, putBackQty: 3, putBackLocationCode: "HN-A02-03-01-A" }
        : line,
    );
    renderSection({ task: task("CANCELLED"), lines: returned });
    expect(screen.getByText(PUT_BACK_LABELS.returnedTo(3, "HN-A02-03-01-A"))).toBeInTheDocument();
  });

  it("lỗi tải → thông báo + Thử lại", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    renderSection({ lines: undefined, error: new Error("boom"), onRetry });
    expect(screen.getByText(L.loadError)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Thử lại/ }));
    expect(onRetry).toHaveBeenCalled();
  });
});
