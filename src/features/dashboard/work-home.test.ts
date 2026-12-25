/**
 * Bố cục "Kiểu C" của "Việc của bạn": phân hệ khai theo mã hàng, hàng 0 vẫn hiện, thẻ xếp theo mức khẩn, hàng lưới cân đối,
 * tổng không cộng hàng tập con và không bao giờ đoán số.
 */
import { describe, expect, it } from "vitest";

import { WORK_PLACEMENTS } from "./work-areas";
import {
  balancedSpans,
  buildWorkAreas,
  isClearDay,
  lateCount,
  overdueNote,
  summarize,
  sumCounts,
  urgentRows,
} from "./work-home";
import { workQueueCards } from "./work-queues";

import type { WorkPlacement } from "./work-areas";
import type { WorkRowState, WorkRowStatus } from "./work-home";

const PROFILES = ["sales", "sales-lead", "finance", "operations"] as const;

function state(
  key: string,
  placement: WorkPlacement,
  count: number | undefined,
  status: WorkRowStatus = count === undefined ? "loading" : "ready",
): WorkRowState {
  return {
    row: {
      key,
      label: key,
      permissions: ["x:READ"],
      path: `/${key}`,
      params: {},
      field: "totalElements",
      route: `/admin/${key}`,
    },
    placement,
    count,
    status,
    retry: () => {},
  };
}

describe("phân hệ khai tường minh theo mã hàng", () => {
  it.each(PROFILES)("%s: mọi hàng có đúng một phân hệ, không khai thừa mã không có", (profile) => {
    const keys = workQueueCards(profile, "2026-11-29").flatMap((card) =>
      card.rows.map((row) => row.key),
    );
    expect(Object.keys(WORK_PLACEMENTS[profile]).sort()).toEqual([...keys].sort());
    for (const placement of Object.values(WORK_PLACEMENTS[profile]))
      if (placement.partOf) expect(keys).toContain(placement.partOf);
  });

  it("tiền tách ba phân hệ: thu tiền, tín dụng, hoá đơn", () => {
    const area = (key: string) => WORK_PLACEMENTS.finance[key]?.area;
    expect(["bank-received", "bank-needs-review", "installments-owing"].map(area)).toEqual([
      "collections",
      "collections",
      "collections",
    ]);
    expect(
      ["contract-credit-reviews", "credit-holds", "credit-requests-pending"].map(area),
    ).toEqual(["credit", "credit", "credit"]);
    expect(["invoices-draft", "invoices-rejected"].map(area)).toEqual(["invoices", "invoices"]);
  });

  it("hàng quá hạn là tập con của hàng cha (không cộng lại)", () => {
    expect(WORK_PLACEMENTS.sales["installments-overdue"]).toEqual({
      area: "collections",
      kind: "overdue",
      labelSaysOverdue: true,
      partOf: "installments-owing",
    });
    expect(WORK_PLACEMENTS.finance["installments-overdue"]?.partOf).toBe("installments-owing");
    expect(WORK_PLACEMENTS.sales["deliveries-overdue"]?.partOf).toBe("deliveries-to-decide");
  });
});

describe("buildWorkAreas", () => {
  const quotes = (kind: WorkPlacement["kind"] = "todo"): WorkPlacement => ({
    area: "quotes",
    kind,
  });

  it("hàng 0 vẫn hiện; thẻ toàn 0 vẫn có; hàng đang tải / lỗi vẫn hiện; phân hệ không có hàng nào thì không có thẻ", () => {
    const areas = buildWorkAreas([
      state("a", quotes(), 0),
      state("b", quotes(), 2),
      state("c", { area: "chat", kind: "todo" }, 0),
      state("d", { area: "invoices", kind: "todo" }, undefined),
      state("e", { area: "credit", kind: "todo" }, undefined, "error"),
    ]);
    expect(areas.map((model) => model.area.key).sort()).toEqual(
      ["chat", "credit", "invoices", "quotes"].sort(),
    );
    expect(areas.find((m) => m.area.key === "quotes")?.own.map((s) => s.row.key)).toEqual([
      "a",
      "b",
    ]);
    const chat = areas.find((m) => m.area.key === "chat");
    expect(chat?.own.map((s) => s.row.key)).toEqual(["c"]);
    expect(chat?.total).toBe(0);
    expect(areas.some((m) => m.area.key === "contracts")).toBe(false);
  });

  it("bộ thẻ không phụ thuộc số đếm: đang tải và đã có số (kể cả 0) cho cùng danh sách thẻ, cùng hàng", () => {
    const placements: [string, WorkPlacement][] = [
      ["a", quotes()],
      ["b", { area: "chat", kind: "todo" }],
      ["c", { area: "invoices", kind: "waiting" }],
    ];
    const shape = (areas: ReturnType<typeof buildWorkAreas>) =>
      areas
        .map((m) => `${m.area.key}:${[...m.own, ...m.waiting].map((s) => s.row.key).join(",")}`)
        .sort();
    const loading = buildWorkAreas(placements.map(([key, p]) => state(key, p, undefined)));
    const zero = buildWorkAreas(placements.map(([key, p]) => state(key, p, 0)));
    expect(shape(zero)).toEqual(shape(loading));
    expect(zero).toHaveLength(3);
  });

  it("thứ tự: có quá hạn → có việc của mình → chỉ còn chờ người khác; cùng mức giữ thứ tự luồng", () => {
    const areas = buildWorkAreas([
      state("chat-waiting", { area: "chat", kind: "waiting" }, 3),
      state("quote", quotes(), 1),
      state("contract", { area: "contracts", kind: "todo" }, 1),
      state("late", { area: "collections", kind: "overdue" }, 2),
    ]);
    expect(areas.map((model) => model.area.key)).toEqual([
      "collections",
      "quotes",
      "contracts",
      "chat",
    ]);
  });

  it("việc chờ người khác tách riêng, không vào tổng của thẻ", () => {
    const [model] = buildWorkAreas([
      state("mine", quotes(), 2),
      state("theirs", quotes("waiting"), 5),
    ]);
    expect(model?.own.map((s) => s.row.key)).toEqual(["mine"]);
    expect(model?.waiting.map((s) => s.row.key)).toEqual(["theirs"]);
    expect(model?.total).toBe(2);
  });

  it("phần quá hạn của việc chờ người khác là việc của người xem: vào tổng của thẻ như ở dòng đầu trang", () => {
    const unanswered = {
      ...state("unanswered", quotes("waiting"), 5),
      age: { text: "6 ngày", late: 3, deadlineDays: 3 },
    };
    const states = [state("mine", quotes(), 2), unanswered];
    expect(buildWorkAreas(states)[0]?.total).toBe(5);
    expect(summarize(states).items).toBe(5);
  });
});

describe("tổng và tóm tắt", () => {
  const owing = state("owing", { area: "collections", kind: "todo" }, 18);
  const late = state("late", { area: "collections", kind: "overdue", partOf: "owing" }, 7);
  const waiting = state("sign", { area: "contracts", kind: "waiting" }, 3);

  it("hàng tập con không cộng vào số việc nhưng là số quá hạn", () => {
    expect(summarize([owing, late, waiting])).toEqual({ items: 18, overdue: 7, waiting: 3 });
  });

  const unanswered = (late: number, count = 4): WorkRowState => ({
    ...state("unanswered", { area: "quotes", kind: "waiting" }, count),
    age: { text: "6 ngày", late, deadlineDays: 3 },
  });

  it("báo giá quá mốc nhắc: tính vào việc và vào quá hạn, không tính lại ở số đang chờ", () => {
    expect(summarize([owing, late, waiting, unanswered(2)])).toEqual({
      items: 20,
      overdue: 9,
      waiting: 5,
    });
  });

  it("chưa đọc được tuổi của báo giá thì chưa nói tổng nào (số không nhảy khi tuổi về)", () => {
    expect(summarize([owing, late, waiting], true)).toEqual({
      items: undefined,
      overdue: undefined,
      waiting: undefined,
    });
  });

  it("phần quá hạn của một hàng: cả hàng quá hạn, hoặc số BE nói; không vượt số của hàng, không đoán", () => {
    expect(lateCount(late)).toBe(7);
    expect(lateCount(owing)).toBe(0);
    expect(lateCount(unanswered(2))).toBe(2);
    expect(lateCount(unanswered(9, 4))).toBe(4);
    expect(
      lateCount(state("l", { area: "collections", kind: "overdue" }, undefined, "error")),
    ).toBe(0);
  });

  it("một hàng quá hạn chưa có số → số quá hạn chưa biết", () => {
    const failed = state("l", { area: "collections", kind: "overdue" }, undefined, "error");
    expect(summarize([owing, late, failed]).overdue).toBeUndefined();
  });

  it("còn hàng đang tải hoặc lỗi → tổng chưa biết (không bao giờ đoán 0)", () => {
    const loading = state("x", { area: "quotes", kind: "todo" }, undefined);
    const failed = state("y", { area: "quotes", kind: "todo" }, undefined, "error");
    expect(sumCounts([owing, loading])).toBeUndefined();
    expect(summarize([owing, failed]).items).toBeUndefined();
  });

  it("dải Làm ngay: chỉ hàng quá hạn có việc", () => {
    const zeroLate = state("z", { area: "chat", kind: "overdue" }, 0);
    expect(urgentRows([owing, late, zeroLate]).map((s) => s.row.key)).toEqual(["late"]);
  });

  it("ngày trống: mọi hàng đã có số và đều 0; hàng lỗi thì không coi là trống", () => {
    const zero = state("a", { area: "quotes", kind: "todo" }, 0);
    expect(isClearDay([zero, { ...zero, row: { ...zero.row, key: "b" } }])).toBe(true);
    expect(
      isClearDay([zero, state("c", { area: "quotes", kind: "todo" }, undefined, "error")]),
    ).toBe(false);
    expect(isClearDay([])).toBe(false);
  });
});

describe("balancedSpans — lưới 12 cột, hàng cân đối, không thẻ lẻ loi", () => {
  it.each([
    [1, 3, [12]],
    [2, 3, [6, 6]],
    [3, 3, [4, 4, 4]],
    [4, 3, [6, 6, 6, 6]],
    [5, 3, [4, 4, 4, 6, 6]],
    [6, 3, [4, 4, 4, 4, 4, 4]],
    [7, 3, [4, 4, 4, 6, 6, 6, 6]],
    [5, 4, [4, 4, 4, 6, 6]],
    [7, 4, [3, 3, 3, 3, 4, 4, 4]],
    [8, 4, [3, 3, 3, 3, 3, 3, 3, 3]],
    [3, 2, [6, 6, 12]],
  ])("%i thẻ, tối đa %i một hàng → %j", (count, perRow, spans) => {
    expect(balancedSpans(count, perRow)).toEqual(spans);
  });

  it("mọi hàng lấp đủ 12 cột (không có lỗ)", () => {
    for (let count = 1; count <= 13; count++)
      for (const perRow of [2, 3, 4]) {
        let filled = 0;
        for (const span of balancedSpans(count, perRow)) filled = (filled + span) % 12;
        expect(filled, `${count}/${perRow}`).toBe(0);
      }
  });
});

describe("overdueNote — không lặp chữ quá hạn (cờ khai theo hàng, không dò nhãn)", () => {
  it("hàng khai labelSaysOverdue → không thêm; không khai → thêm đúng một lần; không quá hạn → không có", () => {
    const flagged = state("a", { area: "collections", kind: "overdue", labelSaysOverdue: true }, 1);
    const plain = state("b", { area: "collections", kind: "overdue" }, 1);
    expect(overdueNote(flagged)).toBeUndefined();
    expect(overdueNote(plain)).toBe("quá hạn");
    expect(overdueNote(state("c", { area: "quotes", kind: "todo" }, 1))).toBeUndefined();
  });

  it.each(PROFILES)(
    "%s: hàng quá hạn có nhãn nói quá hạn đều khai cờ (và ngược lại)",
    (profile) => {
      for (const row of workQueueCards(profile, "2026-11-29").flatMap((card) => card.rows)) {
        const placement = WORK_PLACEMENTS[profile][row.key];
        if (placement?.kind !== "overdue") continue;
        expect(!!placement.labelSaysOverdue, row.key).toBe(
          row.label.toLocaleLowerCase("vi").includes("quá hạn"),
        );
      }
    },
  );
});
