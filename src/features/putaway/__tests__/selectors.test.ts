import { describe, expect, it } from "vitest";

import {
  filterPutawayColumns,
  filterPutawayTasks,
  freeVolumeText,
  freeWeightText,
  hasTextFilter,
  nextPendingTask,
  sortByLpn,
} from "../selectors";
import { task } from "./fixtures";

const EMPTY = { q: "" };
const rows = [
  task({
    id: "a",
    lpn: "LPN-3",
    sku: "SKU-RED",
    lotNumber: "LOT-X",
    sourceLocationCode: "HCM-RCV01",
  }),
  task({ id: "b", lpn: "LPN-1", sku: "SKU-BLUE", lotNumber: null, sourceLocationCode: "HCM-QC01" }),
  task({
    id: "c",
    lpn: "LPN-2",
    sku: "SKU-RED",
    lotNumber: "LOT-Y",
    sourceLocationCode: "HCM-RCV01",
  }),
];

describe("filterPutawayTasks", () => {
  it("không có lọc → giữ mọi dòng", () => {
    expect(filterPutawayTasks(rows, EMPTY)).toHaveLength(3);
  });

  it("search chính quét LPN / SKU / lô / vị trí, không phân biệt hoa thường, bỏ khoảng trắng", () => {
    expect(filterPutawayTasks(rows, { ...EMPTY, q: "  lot-y " }).map((r) => r.id)).toEqual(["c"]);
    expect(filterPutawayTasks(rows, { ...EMPTY, q: "qc01" }).map((r) => r.id)).toEqual(["b"]);
  });

  it("hasTextFilter chỉ bật khi có chữ thật", () => {
    expect(hasTextFilter(EMPTY)).toBe(false);
    expect(hasTextFilter({ ...EMPTY, q: "   " })).toBe(false);
    expect(hasTextFilter({ q: "1" })).toBe(true);
  });
});

describe("sortByLpn", () => {
  it("sắp theo LPN, không đổi mảng gốc", () => {
    expect(sortByLpn(rows).map((r) => r.lpn)).toEqual(["LPN-1", "LPN-2", "LPN-3"]);
    expect(rows[0]?.lpn).toBe("LPN-3");
  });
});

describe("định dạng chỗ còn trống", () => {
  it("null = không giới hạn (docs 05 BR-03)", () => {
    expect(freeVolumeText(null)).toBeNull();
    expect(freeWeightText(undefined)).toBeNull();
  });

  it("kiểu vi-VN, bỏ số 0 thừa", () => {
    expect(freeVolumeText(8.304)).toBe("8,304");
    expect(freeVolumeText(8.4)).toBe("8,4");
    expect(freeWeightText(240)).toBe("240");
  });
});

describe("nextPendingTask — nút 'Cất thùng tiếp theo (còn N)'", () => {
  it("lấy thùng chờ cất kế tiếp theo thứ tự LPN, bỏ thùng vừa cất và thùng đã xong", () => {
    const list = [
      task({ id: "a", lpn: "LPN-3", status: "PENDING" }),
      task({ id: "b", lpn: "LPN-1", status: "DONE" }),
      task({ id: "c", lpn: "LPN-2", status: "PENDING" }),
      task({ id: "d", lpn: "LPN-0", status: "PENDING" }),
    ];
    const next = nextPendingTask(list, "d");
    expect(next.task?.id).toBe("c");
    expect(next.remaining).toBe(2);
  });

  it("thùng kế tiếp vẫn theo LPN dù danh sách hiện theo thứ tự BE (mới sửa nhất trước)", () => {
    // Thứ tự BE: LPN-9 mới nhất ở đầu; thùng vừa cất là LPN-5
    const beOrder = [
      task({ id: "n9", lpn: "LPN-9", status: "PENDING" }),
      task({ id: "n5", lpn: "LPN-5", status: "DONE" }),
      task({ id: "n2", lpn: "LPN-2", status: "PENDING" }),
      task({ id: "n7", lpn: "LPN-7", status: "PENDING" }),
    ];
    expect(nextPendingTask(beOrder, "n5").task?.lpn).toBe("LPN-2");
    // Không đổi mảng gốc (danh sách đang hiện không bị xếp lại)
    expect(beOrder.map((r) => r.lpn)).toEqual(["LPN-9", "LPN-5", "LPN-2", "LPN-7"]);
  });

  it("không còn thùng nào → task null, còn 0", () => {
    expect(nextPendingTask([task({ id: "a", status: "DONE" })], "a")).toEqual({
      task: null,
      remaining: 0,
    });
  });
});

describe("filterPutawayColumns — lọc trên header cột (FE)", () => {
  const NONE = { lpn: "", sku: "", lot: "", location: "", source: [], status: [] };

  it("không lọc gì → giữ mọi dòng", () => {
    expect(filterPutawayColumns(rows, NONE)).toHaveLength(rows.length);
  });

  it("chữ theo từng cột, không phân biệt hoa thường; các cột cộng dồn (AND)", () => {
    expect(filterPutawayColumns(rows, { ...NONE, sku: "red" }).map((r) => r.id)).toEqual([
      "a",
      "c",
    ]);
    expect(
      filterPutawayColumns(rows, { ...NONE, location: "rcv", lot: "x" }).map((r) => r.id),
    ).toEqual(["a"]);
    expect(filterPutawayColumns(rows, { ...NONE, lot: "x", sku: "blue" })).toEqual([]);
  });

  it("nguồn / trạng thái chọn nhiều", () => {
    const mixed = [
      task({ id: "r", source: "RECEIPT", status: "PENDING" }),
      task({ id: "q", source: "QUARANTINE_RELEASE", status: "IN_PROGRESS" }),
    ];
    expect(filterPutawayColumns(mixed, { ...NONE, source: ["RECEIPT"] }).map((r) => r.id)).toEqual([
      "r",
    ]);
    expect(
      filterPutawayColumns(mixed, { ...NONE, status: ["PENDING", "IN_PROGRESS"] }),
    ).toHaveLength(2);
  });
});
