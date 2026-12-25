/** Dàn chữ giống hệt studio (cùng bộ ca với storefront) và tách từng chữ cái đứng đúng chỗ. */

import { describe, expect, it } from "vitest";

import { lettersOf, layoutText } from "../text/text-layout";
import { FONTS } from "./fixtures";
import { LAYOUT_CASES, LAYOUT_EXPECTED, measureCase } from "./text-layout-cases";

const round = (mm: number) => Math.round(mm * 1000) / 1000 || 0;
const styleOf = (style: (typeof LAYOUT_CASES)[number]["style"]) => ({
  ...style,
  fontCode: "be-vietnam-pro",
});

describe("layoutText", () => {
  it.each(LAYOUT_CASES)("giống studio: $name", ({ name, style }) => {
    const layout = layoutText(styleOf(style), FONTS, measureCase);
    expect([
      round(layout.widthMm),
      round(layout.heightMm),
      layout.lines.map((line) => [line.xMm, line.widthMm, line.baselineMm].map(round)),
    ]).toEqual(LAYOUT_EXPECTED[name]);
  });

  it("phông không có nghiêng thì không vẽ nghiêng", () => {
    const style = { ...styleOf(LAYOUT_CASES[0]!.style), fontCode: "lobster", italic: true };
    expect(layoutText(style, FONTS, measureCase).italic).toBe(false);
  });
});

describe("lettersOf", () => {
  const letters = (content: string, letterSpacingEm = 0) =>
    lettersOf({ ...styleOf(LAYOUT_CASES[0]!.style), content, letterSpacingEm }, FONTS, measureCase);

  it("mỗi chữ bắt đầu ở chỗ nó đứng trong từ, tính cả kerning và giãn chữ", () => {
    const layout = layoutText(
      { ...styleOf(LAYOUT_CASES[0]!.style), content: "AVA", letterSpacingEm: 0.1 },
      FONTS,
      measureCase,
    );
    const mmPerPx = layout.fontSizeMm / 100;
    const width = (text: string) => measureCase(text).width;
    const [a, v, last] = letters("AVA", 0.1);
    expect(a?.xMm).toBeCloseTo(layout.lines[0]!.xMm);
    expect((v?.xMm ?? 0) - (a?.xMm ?? 0)).toBeCloseTo(
      (width("AV") - width("V")) * mmPerPx + layout.letterSpacingMm,
    );
    expect((last?.xMm ?? 0) + width("A") * mmPerPx).toBeCloseTo(layout.widthMm / 2);
  });

  it("bỏ khoảng trắng, giữ dấu tiếng Việt cùng chữ, mỗi dòng một hàng", () => {
    const result = letters("Tết ấm\náp");
    expect(result.map((letter) => letter.text)).toEqual(["T", "ế", "t", "ấ", "m", "á", "p"]);
    expect(new Set(result.map((letter) => letter.yMm)).size).toBe(2);
  });
});
