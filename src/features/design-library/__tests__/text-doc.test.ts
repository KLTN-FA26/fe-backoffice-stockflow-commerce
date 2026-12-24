/** Mô hình của màn soạn: đọc / dựng lại mẫu, các thao tác, gióng và hoàn tác. */

import { describe, expect, it } from "vitest";

import { historyOf, record, redo, undo } from "../text/history";
import { docProblem } from "../text/problems";
import { snapMove } from "../text/snap";
import { coloursOf, docOf, EMPTY_DOC, partBox, templateOf } from "../text/text-doc";
import {
  addPart,
  changePart,
  duplicatePart,
  movePart,
  removePart,
  restackPart,
  scalePart,
  setAlign,
  setFont,
  splitPart,
} from "../text/text-ops";
import { FONTS, part, textRow } from "./fixtures";
import { measureCase } from "./text-layout-cases";

import type { TextDoc } from "../text/text-doc";

const KIT = { fonts: FONTS, measure: measureCase };
const ROW = textRow();
const open = (): TextDoc => docOf(ROW);
const first = (doc: TextDoc) => {
  const found = doc.parts[0];
  if (!found) throw new Error("mẫu không có phần nào");
  return found;
};
const ids = () => {
  let n = 0;
  return () => `new-${(n += 1)}`;
};

/** Mẫu đã nằm giữa sẵn, như mọi mẫu trong kho. */
const centred = () => templateOf(open(), KIT);

describe("docOf / templateOf", () => {
  it("mở ra lưu lại không đổi gì", () => {
    const saved = centred();
    expect(templateOf(docOf(saved), KIT)).toEqual(saved);
  });

  it("cả cụm dời về giữa, khoảng cách giữa các phần giữ nguyên", () => {
    const doc = open();
    const moved = doc.parts.reduce((next, each) => movePart(next, each.id, 40, -12), doc);
    expect(templateOf(moved, KIT)).toEqual(templateOf(doc, KIT));
  });

  it("hai màu trùng nhau gộp làm một, màu không dùng bị bỏ, màu mới xếp cuối", () => {
    const doc = open();
    const same = changePart(doc, first(doc).id, (each) => ({ ...each, color: "#1F6B45" }));
    expect(templateOf(same, KIT)).toMatchObject({
      colours: ["#1F6B45"],
      parts: [{ slot: 0 }, { slot: 0 }],
    });
    const outlined = changePart(doc, first(doc).id, (each) => ({
      ...each,
      outline: { color: "#FFFFFF", widthMm: 0.6 },
    }));
    const { colours, parts } = templateOf(outlined, KIT);
    expect(colours).toEqual(["#C4161C", "#1F6B45", "#FFFFFF"]);
    expect(parts[0]?.outline).toEqual({ slot: 2, widthMm: 0.6 });
    expect(parts[1]).not.toHaveProperty("outline");
  });
});

describe("thao tác trên phần chữ", () => {
  it("đổi lề mà chữ đứng yên", () => {
    const doc = open();
    const before = partBox(first(doc), KIT);
    for (const align of ["left", "right", "center"] as const) {
      const after = partBox(first(setAlign(doc, first(doc).id, align, KIT)), KIT);
      expect(after.x).toBeCloseTo(before.x, 1);
    }
  });

  it("đổi phông thì bỏ đậm / nghiêng mà phông mới không có", () => {
    const doc = docOf({ colours: ["#000000"], parts: [part({ bold: true, italic: true })] });
    const { id } = first(doc);
    expect(first(setFont(doc, id, "lobster", FONTS))).toMatchObject({ bold: false, italic: false });
    expect(first(setFont(doc, id, "oswald", FONTS))).toMatchObject({ bold: true, italic: false });
  });

  it("kéo cỡ quanh tâm, không vượt giới hạn", () => {
    const doc = setAlign(open(), "không có", "left", KIT);
    const left = setAlign(doc, first(doc).id, "left", KIT);
    const before = partBox(first(left), KIT);
    const after = partBox(first(scalePart(left, first(left).id, 1.5, KIT)), KIT);
    expect(after.width / before.width).toBeCloseTo(1.5, 1);
    expect(after.x + after.width / 2).toBeCloseTo(before.x + before.width / 2, 1);
    expect(first(scalePart(left, first(left).id, 100, KIT)).sizePt).toBe(400);
    expect(first(scalePart(left, first(left).id, 0, KIT)).sizePt).toBe(4);
  });

  it("phần mới nằm dưới cụm, lấy màu đầu của mẫu; mẫu trống thì nằm giữa", () => {
    expect(first(addPart(EMPTY_DOC, "a", "Chữ mới", KIT))).toMatchObject({ xMm: 0, yMm: 0 });
    const doc = open();
    const added = addPart(doc, "a", "Chữ mới", KIT).parts.at(-1);
    if (!added) throw new Error("không thêm được");
    const lowest = Math.max(
      ...doc.parts.map((each) => partBox(each, KIT)).map((b) => b.y + b.height),
    );
    expect(partBox(added, KIT).y).toBeCloseTo(lowest, 1);
    expect(added.color).toBe("#C4161C");
  });

  it("nhân bản, đổi lớp, xoá", () => {
    const doc = open();
    const [a, b] = doc.parts;
    const copy = duplicatePart(doc, a?.id ?? "", "copy");
    expect(copy.parts.map((each) => each.content)).toEqual(["HELLO", "HELLO", "bạn"]);
    expect(copy.parts[1]).toMatchObject({ id: "copy", xMm: 3 });
    expect(restackPart(doc, a?.id ?? "", 1).parts).toEqual([b, a]);
    expect(restackPart(doc, a?.id ?? "", -1)).toBe(doc);
    expect(removePart(doc, a?.id ?? "").parts).toEqual([b]);
  });

  it("tách từng chữ: mỗi chữ một phần, đứng đúng chỗ cũ, cùng kiểu", () => {
    const doc = open();
    const whole = partBox(first(doc), KIT);
    const result = splitPart(doc, first(doc).id, KIT, ids());
    const letters = result?.doc.parts.slice(0, 5) ?? [];
    expect(letters.map((each) => each.content).join("")).toBe("HELLO");
    expect(result?.doc.parts).toHaveLength(6);
    expect(result?.ids[0]).toBe("new-1");
    const boxes = letters.map((each) => partBox(each, KIT));
    expect(boxes[0]?.x).toBeCloseTo(whole.x, 1);
    expect((boxes[4]?.x ?? 0) + (boxes[4]?.width ?? 0)).toBeCloseTo(whole.x + whole.width, 1);
    for (const box of boxes) expect(box.y).toBeCloseTo(whole.y, 1);
    expect(coloursOf(result?.doc ?? doc)).toEqual(coloursOf(doc));
  });

  it("tách ra quá 40 phần thì không tách", () => {
    const doc = docOf({ colours: ["#000000"], parts: [part({ content: "a".repeat(41) })] });
    expect(splitPart(doc, first(doc).id, KIT, ids())).toBeNull();
  });
});

describe("docProblem", () => {
  const colours = Array.from({ length: 7 }, (_, i) => `#00000${i}`);
  it.each([
    ["Mẫu cần ít nhất một phần chữ.", EMPTY_DOC],
    [
      "Mẫu đang dùng 7 màu, tối đa 6 màu.",
      docOf({ colours, parts: colours.map((_, slot) => part({ slot })) }),
    ],
    ["Có phần chữ chưa có nội dung.", docOf({ colours, parts: [part({ content: " \n" })] })],
    [
      "Mẫu có tối đa 40 phần chữ.",
      docOf({ colours, parts: Array.from({ length: 41 }, () => part()) }),
    ],
  ])("%s", (message, doc) => expect(docProblem(doc)).toBe(message));

  it("mẫu đủ điều kiện thì không báo gì", () => expect(docProblem(open())).toBeNull());
});

describe("snapMove", () => {
  const box = { x: 0, y: 0, width: 10, height: 4 };
  const other = { x: 30, y: 20, width: 20, height: 6 };
  it("bắt tâm vào tâm khi đủ gần", () => {
    expect(snapMove(box, [other], { dx: 34.4, dy: 5 }, 1)).toEqual({
      dx: 35,
      dy: 5,
      x: 40,
      y: null,
    });
  });
  it("chọn đường gần nhất; xa thì để yên", () => {
    const snapped = snapMove(box, [other], { dx: 29.7, dy: 20.2 }, 1);
    expect(snapped.dx).toBeCloseTo(30);
    expect(snapped.dy).toBeCloseTo(20);
    expect(snapMove(box, [other], { dx: 3, dy: 3 }, 1)).toEqual({ dx: 3, dy: 3, x: null, y: null });
  });
});

describe("history", () => {
  it("hoàn tác, làm lại; đổi mới thì bỏ phần làm lại", () => {
    const h = record(record(historyOf(1), 2), 3);
    expect(undo(h).present).toBe(2);
    expect(redo(undo(h)).present).toBe(3);
    expect(record(undo(h), 9).future).toEqual([]);
    expect(undo(historyOf(1)).present).toBe(1);
    expect(redo(h)).toBe(h);
  });
  it("các lần gõ liền nhau cùng nhãn là một bước", () => {
    const h = record(
      record(record(historyOf("a"), "ab", "content"), "abc", "content"),
      "x",
      "size",
    );
    expect(undo(h).present).toBe("abc");
    expect(undo(undo(h)).present).toBe("a");
  });
  it("sau khi hoàn tác thì gõ tiếp là bước mới", () => {
    const h = undo(record(record(historyOf("a"), "b"), "c", "content"));
    expect(undo(record(h, "d", "content")).present).toBe("b");
  });
});
