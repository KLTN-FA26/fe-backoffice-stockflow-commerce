/**
 * Dàn chữ ra mm: bản sao `layoutText` của storefront (`engine/render/text-layout.ts`). Dòng chỉ ngắt ở `\n`; đo ở cỡ 100 px
 * rồi nhân lên; mỗi dòng cao `lineHeight × cỡ chữ`, chữ nằm giữa dòng.
 */

import { FALLBACK_FONT_FAMILY, fontCss } from "./fonts";
import { graphemes, shapedGraphemes } from "./graphemes";

import type { TextFonts, TextMeasurer } from "./fonts";

const REFERENCE_SIZE_PX = 100;
const MM_PER_PT = 25.4 / 72;

export interface TextStyle {
  content: string;
  fontCode: string;
  sizePt: number;
  bold: boolean;
  italic: boolean;
  align: "left" | "center" | "right";
  letterSpacingEm: number;
  lineHeight: number;
}
/** Một dòng, toạ độ tính từ tâm khung chữ (y xuống). */
export interface TextLine {
  text: string;
  xMm: number;
  widthMm: number;
  baselineMm: number;
}
export interface TextLayout {
  lines: TextLine[];
  widthMm: number;
  heightMm: number;
  fontSizeMm: number;
  letterSpacingMm: number;
  family: string;
  bold: boolean;
  italic: boolean;
}

function faceOf(style: TextStyle, fonts: TextFonts) {
  const font = fonts[style.fontCode];
  return {
    family: font?.family ?? FALLBACK_FONT_FAMILY,
    bold: style.bold,
    italic: style.italic && (font?.italic ?? false),
  };
}

export function layoutText(style: TextStyle, fonts: TextFonts, measure: TextMeasurer): TextLayout {
  const face = faceOf(style, fonts);
  const css = fontCss(face, REFERENCE_SIZE_PX);
  const fontSizeMm = style.sizePt * MM_PER_PT;
  const mmPerPx = fontSizeMm / REFERENCE_SIZE_PX;
  const pitchMm = style.lineHeight * fontSizeMm;

  const measured = style.content.split("\n").map((text) => {
    const m = measure(text, css);
    const gaps = Math.max(0, graphemes(text).length - 1);
    return {
      text,
      widthMm: Math.max(0, m.width * mmPerPx + gaps * style.letterSpacingEm * fontSizeMm),
      ascentMm: m.ascent * mmPerPx,
      descentMm: m.descent * mmPerPx,
    };
  });
  const widthMm = Math.max(...measured.map((line) => line.widthMm));
  const heightMm = measured.length * pitchMm;
  const ascentMm = Math.max(...measured.map((line) => line.ascentMm));
  const descentMm = Math.max(...measured.map((line) => line.descentMm));
  const halfLeadingMm = (pitchMm - (ascentMm + descentMm)) / 2;
  const startOf = (lineMm: number) =>
    ({ left: -widthMm / 2, center: -lineMm / 2, right: widthMm / 2 - lineMm })[style.align];

  return {
    ...face,
    lines: measured.map(({ text, widthMm: lineMm }, i) => ({
      text,
      xMm: startOf(lineMm),
      widthMm: lineMm,
      baselineMm: -heightMm / 2 + i * pitchMm + halfLeadingMm + ascentMm,
    })),
    widthMm,
    heightMm,
    fontSizeMm,
    letterSpacingMm: style.letterSpacingEm * fontSizeMm,
  };
}

/** Từng chữ cái của từng dòng (bỏ khoảng trắng) và chỗ nó bắt đầu, đã tính kerning và giãn chữ. */
export function lettersOf(style: TextStyle, fonts: TextFonts, measure: TextMeasurer) {
  const layout = layoutText(style, fonts, measure);
  const css = fontCss(layout, REFERENCE_SIZE_PX);
  const mmPerPx = layout.fontSizeMm / REFERENCE_SIZE_PX;
  const pitchMm = style.lineHeight * layout.fontSizeMm;
  return layout.lines.flatMap((line, row) =>
    shapedGraphemes(line.text, (text) => measure(text, css).width).flatMap(({ text, start }, i) =>
      text.trim() === ""
        ? []
        : [
            {
              text,
              xMm: line.xMm + start * mmPerPx + i * layout.letterSpacingMm,
              /** Giữa dòng chứa chữ. */
              yMm: -layout.heightMm / 2 + (row + 0.5) * pitchMm,
            },
          ],
    ),
  );
}
