import { describe, expect, it } from "vitest";

import {
  filterCycleCountsOnPage,
  countProgress,
  filterLines,
  isFullyCounted,
  lineState,
  lineVariance,
  recountableLines,
  showsBooks,
} from "./cycle-count-selectors";
import { cycleCountLineFixture as line, cycleCountSummaryFixture as summary } from "./test-support";

const adjustment = (status: string) => ({
  id: crypto.randomUUID(),
  number: "ADJ-1",
  direction: "WRITE_OFF",
  status,
});

describe("line state", () => {
  it("is pending until the backend states `found`, then present or missing", () => {
    expect(lineState(line())).toBe("pending");
    expect(lineState(line({ found: true }))).toBe("present");
    expect(lineState(line({ found: false }))).toBe("missing");
  });

  it("counts progress from the lines, not from a total the screen computes elsewhere", () => {
    expect(countProgress([line(), line({ found: true }), line({ found: false })])).toEqual({
      counted: 2,
      total: 3,
    });
    expect(countProgress([])).toEqual({ counted: 0, total: 0 });
  });

  it("a sheet is fully counted only when every line is counted — and an empty sheet is not", () => {
    expect(isFullyCounted([line({ found: true }), line({ found: false })])).toBe(true);
    expect(isFullyCounted([line({ found: true }), line()])).toBe(false);
    expect(isFullyCounted([])).toBe(false);
  });
});

describe("variance (docs 20 §4.2 c8)", () => {
  it("books it, did not find it = shortage; not booked, found = surplus; the same = none", () => {
    expect(lineVariance(line({ booked: true, found: false }))).toBe("shortage");
    expect(lineVariance(line({ booked: false, found: true }))).toBe("surplus");
    expect(lineVariance(line({ booked: true, found: true }))).toBe("none");
    expect(lineVariance(line({ booked: false, found: false }))).toBe("none");
  });

  it("is unknown to a counter on a blind count (BR-07) and to a line not counted yet", () => {
    expect(lineVariance(line({ found: false }))).toBeNull();
    expect(lineVariance(line({ booked: true }))).toBeNull();
    expect(showsBooks([line(), line({ found: true })])).toBe(false);
    expect(showsBooks([line({ booked: false })])).toBe(true);
  });
});

describe("recount (docs 20 §4.2 d11)", () => {
  it("offers only a line whose variance was rejected and nothing waits on", () => {
    const rejected = line({ adjustments: [adjustment("REJECTED")] });
    const posted = line({ adjustments: [adjustment("POSTED")] });
    const pending = line({ adjustments: [adjustment("PENDING_APPROVAL")] });
    const mixed = line({ adjustments: [adjustment("REJECTED"), adjustment("PENDING_APPROVAL")] });
    const sent = line({ adjustments: [adjustment("REJECTED")], recountRequired: true });
    expect(recountableLines([rejected, posted, pending, mixed, sent, line()])).toEqual([rejected]);
  });
});

describe("filterCycleCountsOnPage (lọc trên trang đang xem — BE không có tham số)", () => {
  const rows = [
    summary({ countNumber: "CC-20261127-7004", triggerType: "MANUAL", plannedDate: "2026-11-27" }),
    summary({
      countNumber: "CC-20261125-7001",
      triggerType: "SHORT_PICK",
      plannedDate: "2026-11-25",
    }),
    summary({ countNumber: "CC-20261124-7001", triggerType: "MANUAL", plannedDate: null }),
  ];
  const none = { code: "", trigger: null, from: "", to: "" };
  const ids = (filters: Parameters<typeof filterCycleCountsOnPage>[1]) =>
    filterCycleCountsOnPage(rows, filters).map((row) => row.countNumber.slice(-9));

  it("không lọc → giữ nguyên", () => {
    expect(ids(none)).toEqual(["1127-7004", "1125-7001", "1124-7001"]);
  });
  it("mã phiếu: trim, không phân biệt hoa thường", () => {
    expect(ids({ ...none, code: "  cc-20261125 " })).toEqual(["1125-7001"]);
  });
  it("nguồn phiếu: đúng một giá trị", () => {
    expect(ids({ ...none, trigger: "MANUAL" })).toEqual(["1127-7004", "1124-7001"]);
  });
  it("ngày kiểm từ – đến (bao gồm hai đầu); phiếu không có ngày bị loại khi đang lọc ngày", () => {
    expect(ids({ ...none, from: "2026-11-25", to: "2026-11-25" })).toEqual(["1125-7001"]);
    expect(ids({ ...none, from: "2026-11-26" })).toEqual(["1127-7004"]);
    expect(ids({ ...none, to: "2026-11-26" })).toEqual(["1125-7001"]);
  });
});

describe("filterLines — lọc dòng phiếu ở FE (BE không có tham số lọc dòng)", () => {
  const lines = [
    line({ lpn: "LPN-A1", locationCode: "HCM-A01-1-B", sku: "CUP-500", lotNumber: "L1" }),
    line({
      lpn: "LPN-B2",
      locationCode: "HCM-B02-1-A",
      sku: "LID-90",
      lotNumber: "L2",
      found: true,
    }),
    line({
      lpn: "LPN-C3",
      locationCode: "HCM-B02-2-A",
      sku: "CUP-500",
      lotNumber: null,
      found: false,
    }),
  ];
  const none = { location: "", lpn: "", sku: "", lot: "", state: "" };
  const lpns = (f: Partial<typeof none>) => filterLines(lines, { ...none, ...f }).map((l) => l.lpn);

  it("no filter keeps every line", () => {
    expect(lpns({})).toEqual(["LPN-A1", "LPN-B2", "LPN-C3"]);
  });
  it("text filters match part of the value, ignoring case and spaces around", () => {
    expect(lpns({ location: " b02 " })).toEqual(["LPN-B2", "LPN-C3"]);
    expect(lpns({ sku: "cup" })).toEqual(["LPN-A1", "LPN-C3"]);
    expect(lpns({ lot: "l2" })).toEqual(["LPN-B2"]);
  });
  it("a missing lot never matches a lot filter", () => {
    expect(lpns({ lot: "L" })).toEqual(["LPN-A1", "LPN-B2"]);
  });
  it("filters by counted state and combines with text filters", () => {
    expect(lpns({ state: "pending" })).toEqual(["LPN-A1"]);
    expect(lpns({ state: "present" })).toEqual(["LPN-B2"]);
    expect(lpns({ state: "missing", location: "b02" })).toEqual(["LPN-C3"]);
  });
});
