import { layoutText } from "@/features/design-library/text/text-layout";

import type { DocPart, TextKit } from "@/features/design-library/text/text-doc";

/** Đơn vị vẽ cho 1 mm: cỡ chữ trong SVG luôn trên mức nhỏ nhất trình duyệt cho đặt. */
export const UNITS_PER_MM = 10;

/** Một phần chữ vẽ như studio vẽ: viền dưới (dày gấp đôi, nửa trong bị nền chữ che), chữ trên. */
export function TextGlyphs({ part, kit }: { part: DocPart; kit: TextKit }) {
  const layout = layoutText(part, kit.fonts, kit.measure);
  const middle = { left: 0.5, center: 0, right: -0.5 }[part.align] * layout.widthMm;
  const lines = layout.lines.map((line) => ({
    text: line.text,
    x: (part.xMm + middle + line.xMm) * UNITS_PER_MM,
    y: (part.yMm + line.baselineMm) * UNITS_PER_MM,
  }));
  return (
    <g
      // Khoảng trắng liền nhau giữ nguyên, như canvas của studio
      style={{
        fontFamily: layout.family,
        fontSize: `${layout.fontSizeMm * UNITS_PER_MM}px`,
        fontWeight: layout.bold ? 700 : 400,
        fontStyle: layout.italic ? "italic" : "normal",
        letterSpacing: `${layout.letterSpacingMm * UNITS_PER_MM}px`,
        whiteSpace: "pre",
      }}
    >
      {part.outline &&
        lines.map(({ text, x, y }, i) => (
          <text
            key={i}
            x={x}
            y={y}
            aria-hidden
            fill="none"
            stroke={part.outline?.color}
            strokeWidth={(part.outline?.widthMm ?? 0) * 2 * UNITS_PER_MM}
            strokeLinejoin="round"
          >
            {text}
          </text>
        ))}
      {lines.map(({ text, x, y }, i) => (
        <text key={i} x={x} y={y} fill={part.color}>
          {text}
        </text>
      ))}
    </g>
  );
}
