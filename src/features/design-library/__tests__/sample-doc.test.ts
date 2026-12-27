/** Bản soạn của mẫu ghép: đọc vào rồi gửi ra y nguyên, đổi màu, và các luật của BR-30 (docs 12 §4.13). */

import { describe, expect, it } from "vitest";

import { LIBRARY_SAMPLE_LABELS as S, SAMPLE_LAYOUTS } from "@/constants";

import { librarySampleDtoSchema } from "../schemas-samples";
import { contrast } from "../sample/contrast";
import { isDrawable, sampleProblems } from "../sample/problems";
import { isSameBody, sampleBodyOf, withKept } from "../sample/sample-body";
import {
  coloursOfPiece,
  copyDocOf,
  EMPTY_SAMPLE,
  inksFor,
  pieceFrom,
  sampleDocOf,
} from "../sample/sample-doc";
import { item, textRow } from "./fixtures";
import { KEY, sampleRow } from "./samples-fixtures";

import type { SampleDoc } from "../sample/sample-doc";

const read = (over: Parameters<typeof sampleRow>[0] = {}) =>
  librarySampleDtoSchema.parse(sampleRow(over));
const doc = (over: Partial<SampleDoc> = {}): SampleDoc => ({ ...sampleDocOf(read()), ...over });
const text = { ...textRow(), kind: "TEXT" as const };

describe("Bản soạn của mẫu ghép", () => {
  it("mở mẫu rồi lưu ngay: công thức gửi đi đúng như máy chủ giữ, cùng thứ tự hình", () => {
    const { id, status, version, lastModifiedAt, ...row } = sampleRow();
    expect([id, status, version, lastModifiedAt]).toHaveLength(4);
    expect(sampleBodyOf(doc())).toEqual({
      ...row,
      // Kích thước hình do máy chủ đọc từ nét, không gửi lại
      pieces: row.pieces.map((piece) => {
        const { width: _w, height: _h, ...sent } = piece as typeof piece & Record<string, unknown>;
        return sent;
      }),
    });
  });

  it("câu trang trí bằng chữ đi vòng về y nguyên, và không nhận 'hình nhỏ'", () => {
    const say = {
      role: "SAY" as const,
      name: "Hello",
      inks: ["B" as const, "PAPER" as const],
      text: { colours: text.colours, parts: text.parts },
    };
    const body = sampleBodyOf(
      sampleDocOf(read({ layout: "WORDS", pieces: [say], saySmall: true })),
    );
    expect(body.pieces).toEqual([say]);
    expect(body.saySmall).toBe(false);
    expect(body).not.toHaveProperty("labelStyle");
  });

  it("đổi kiểu bố cục rồi đổi lại: hình cũ còn nguyên; lúc không dùng thì không gửi", () => {
    const words = doc({ layout: "WORDS" });
    expect(sampleBodyOf(words).pieces.map(({ role }) => role)).toEqual(["GROUND"]);
    expect(isSameBody(sampleBodyOf({ ...words, layout: "LABEL" }), sampleBodyOf(doc()))).toBe(true);
  });

  it("bỏ chọn rồi chọn lại một sản phẩm cùng thứ tự: không tính là đổi", () => {
    const { CUP, BAG } = doc().placements;
    expect(isSameBody(sampleBodyOf(doc({ placements: { BAG, CUP } })), sampleBodyOf(doc()))).toBe(
      true,
    );
  });

  it("màu của hình mới: đậm nhất là màu chữ, còn lại chính, sáng, phụ; trắng là để trống", () => {
    expect(inksFor(["#EEBB00", "#ffffff", "#2b6cb0", "#CC8844", "#DD9955", "#EECC99"])).toEqual([
      "A",
      "PAPER",
      "B",
      "C",
      "D",
      "A",
    ]);
    expect(inksFor(["#EEBB00"])).toEqual(["A"]);
    expect(inksFor(["#FFFFFF"])).toEqual(["PAPER"]);
  });

  it("nền có màu nhạt: lấy màu gốc xong vẫn đọc được chữ", () => {
    const daisies = pieceFrom("GROUND", item({ colours: ["#2B6CB0", "#F2B705"] }));
    const next = { ...EMPTY_SAMPLE, name: "Hoa cúc", placements: { CUP: 1 }, pieces: [daisies] };
    expect(sampleProblems({ ...next, colours: coloursOfPiece(next, daisies) })).toEqual({});
  });

  it("lấy màu gốc: màu đứng trước thắng khi hai màu chung một vai; vai không có trong hình giữ nguyên", () => {
    const piece = {
      ...pieceFrom("GROUND", item({ colours: ["#AA0000", "#FFFFFF", "#00aa00"] })),
      inks: ["C" as const, "PAPER" as const, "C" as const],
    };
    expect(coloursOfPiece(doc(), piece)).toEqual({ ...doc().colours, C: "#AA0000" });
  });

  it("lưu xong thì hình vừa chọn thành bản sao của mẫu; phần chỉnh trong lúc chờ còn nguyên", () => {
    const ground = pieceFrom("GROUND", item());
    const sent = doc({ pieces: [ground, ...doc().pieces.slice(1)] });
    expect(sampleBodyOf(sent).pieces[0]).toMatchObject({ itemId: item().id });
    const now = { ...sent, name: "Đang gõ tiếp" };
    const next = withKept(now, sent, read());
    expect(next.name).toBe("Đang gõ tiếp");
    expect(next.pieces[0]).toMatchObject({ id: ground.id, source: { drawingKey: KEY.ground } });
    expect(sampleBodyOf(next).pieces[0]).not.toHaveProperty("itemId");
  });

  it("nhân bản: chỉ khác tên, tên dài vẫn trong 100 ký tự", () => {
    expect(sampleBodyOf(copyDocOf(read()))).toEqual({
      ...sampleBodyOf(doc()),
      name: "Cắt giấy (bản sao)",
    });
    expect(copyDocOf(read({ name: "a".repeat(100) })).name).toHaveLength(100);
  });
});

describe("Vì sao chưa lưu được (BR-30)", () => {
  it("mẫu đủ và đọc được thì không có gì", () => {
    expect(sampleProblems(doc())).toEqual({});
  });

  it("mẫu trống: tên, loại sản phẩm, hình; chưa xem thử được", () => {
    const problems = sampleProblems(EMPTY_SAMPLE);
    expect(Object.keys(problems)).toEqual(["name", "placements", "pieces"]);
    expect(isDrawable(problems)).toBe(false);
    expect(isDrawable(sampleProblems(doc({ name: "" })))).toBe(true);
  });

  it.each(SAMPLE_LAYOUTS)("%s nói đúng hình còn thiếu", (layout) => {
    const missing = {
      LABEL: S.problems.needs("Nền"),
      RING: S.problems.needs("Vòng quanh tên"),
      STAND: S.problems.needs("Hình dưới chân"),
      BAND: S.problems.needs("Dải ngang"),
      WORDS: undefined,
    }[layout];
    expect(sampleProblems(doc({ layout, pieces: [] })).pieces).toBe(missing);
  });

  it("độ chênh sáng theo WCAG: đen trên trắng 21, dưới 3 là quá nhạt", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrast("#959595", "#FFFFFF")).toBeLessThan(3);
    expect(contrast("#949494", "#FFFFFF")).toBeGreaterThanOrEqual(3);
  });

  it("chữ phải đọc được trên nền của nó: trắng, hoặc màu nhãn", () => {
    const { colours } = doc();
    expect(sampleProblems(doc({ colours: { ...colours, B: "#E7A33A" } }))).toMatchObject({
      "colours.B": S.problems.lettersOnWhite,
      nameInk: S.problems.wordsOnWhite,
    });
    const noFrame = doc({ pieces: doc().pieces.slice(0, 1), labelFill: "B", nameInk: "PAPER" });
    expect(sampleProblems({ ...noFrame, lineInk: "C" })).toEqual({});
    expect(sampleProblems({ ...noFrame, lineInk: "D" })).toEqual({
      lineInk: S.problems.wordsOnLabel,
    });
  });

  it("có khung thì nền nhãn phải để trống", () => {
    expect(sampleProblems(doc({ labelFill: "C" }))).toMatchObject({
      labelFill: S.problems.frameOnPaper,
    });
  });
});
