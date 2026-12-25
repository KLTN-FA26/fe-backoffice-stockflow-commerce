/**
 * Phông của studio và cách đo chữ: bản sao của storefront (`product-design/engine/render/fonts.ts`), để mẫu soạn ở đây
 * hiện trong studio đúng từng mm. Sửa một bên thì sửa cả bên kia (cùng bộ ca `text-layout.test.ts`).
 */

/** `mã phông → họ phông`. `bold` / `italic` chỉ đúng khi phông có mặt chữ 700 / nghiêng thật. */
export type TextFonts = Readonly<
  Record<string, { label: string; family: string; bold: boolean; italic: boolean }>
>;

export const FALLBACK_FONT_FAMILY = "sans-serif";

/** Kích thước một đoạn chữ, tính bằng px ở cỡ ghi trong chuỗi font. */
export type TextMeasurer = (
  text: string,
  fontCss: string,
) => { width: number; ascent: number; descent: number };

const cssFamily = (family: string) =>
  /["',]/.test(family) || family === FALLBACK_FONT_FAMILY ? family : `"${family}"`;

/** Chuỗi `font` của canvas / CSS, ví dụ `italic 700 100px "Lobster"`. */
export function fontCss(
  style: { family: string; bold: boolean; italic: boolean },
  sizePx: number,
): string {
  return `${style.italic ? "italic " : ""}${style.bold ? 700 : 400} ${sizePx}px ${cssFamily(style.family)}`;
}

const sizeOf = (css: string) => Number(/(\d+(?:\.\d+)?)px/.exec(css)?.[1] ?? 16);

/** Không có canvas (jsdom) thì coi mỗi ký tự rộng chừng này em. */
const FALLBACK = { width: 0.55, ascent: 0.8, descent: 0.2 } as const;

function acquireContext(): CanvasRenderingContext2D | null {
  try {
    return typeof document === "undefined"
      ? null
      : document.createElement("canvas").getContext("2d");
  } catch {
    return null;
  }
}

/** Bộ đo dùng một canvas ẩn, tạo ở lần đo đầu. */
export function createCanvasMeasurer(): TextMeasurer {
  let context: CanvasRenderingContext2D | null | undefined;
  return (text, css) => {
    context ??= acquireContext();
    const em = sizeOf(css);
    if (!context) {
      return {
        width: Array.from(text).length * FALLBACK.width * em,
        ascent: FALLBACK.ascent * em,
        descent: FALLBACK.descent * em,
      };
    }
    context.font = css;
    const m = context.measureText(text);
    return {
      width: m.width,
      ascent: m.fontBoundingBoxAscent ?? FALLBACK.ascent * em,
      descent: m.fontBoundingBoxDescent ?? FALLBACK.descent * em,
    };
  };
}
