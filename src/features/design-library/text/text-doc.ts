/** Bản đang soạn của một mẫu chữ: mỗi phần giữ thẳng màu của nó, `colours` / `slot` của BE chỉ dựng lại lúc lưu. */

import { TEXT_TEMPLATE_LIMITS as LIMITS } from "@/constants";

import { layoutText } from "./text-layout";

import type { LibraryText, LibraryTextPart } from "@/features/design-library/types";
import type { TextFonts, TextMeasurer } from "./fonts";

export interface DocPart extends Omit<LibraryTextPart, "slot" | "outline"> {
  id: string;
  color: string;
  outline: { color: string; widthMm: number } | null;
}
export interface TextDoc {
  /** Màu theo thứ tự đã lưu: mở ra lưu lại không đảo thứ tự màu. */
  palette: readonly string[];
  parts: readonly DocPart[];
}
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** Phông và bộ đo, đi kèm mọi phép tính cần kích thước chữ. */
export interface TextKit {
  fonts: TextFonts;
  measure: TextMeasurer;
}

export const newPartId = () => crypto.randomUUID();
export const roundMm = (value: number) => Math.round(value * 100) / 100 || 0;
export const clamp = (value: number, { min, max }: { min: number; max: number }) =>
  Math.min(max, Math.max(min, value));

export const EMPTY_DOC: TextDoc = { palette: [], parts: [] };

export function docOf({ colours, parts }: Pick<LibraryText, "colours" | "parts">): TextDoc {
  const palette = colours.map((colour) => colour.toUpperCase());
  const at = (slot: number) => palette[slot] ?? LIMITS.newColour;
  return {
    palette,
    parts: parts.map(({ slot, outline, ...part }) => ({
      ...part,
      id: newPartId(),
      color: at(slot),
      outline: outline ? { color: at(outline.slot), widthMm: outline.widthMm } : null,
    })),
  };
}

/** Các màu đang dùng: giữ thứ tự cũ, màu mới xếp sau theo thứ tự gặp. */
export function coloursOf({ palette, parts }: TextDoc): string[] {
  const used = new Set(
    parts.flatMap((part) => (part.outline ? [part.color, part.outline.color] : [part.color])),
  );
  return [...new Set([...palette.filter((colour) => used.has(colour)), ...used])];
}

/** Khung của một phần, tính từ gốc của mẫu. */
export function partBox(part: DocPart, { fonts, measure }: TextKit): Box {
  const { widthMm, heightMm } = layoutText(part, fonts, measure);
  const x = { left: 0, center: -widthMm / 2, right: -widthMm }[part.align];
  return { x: part.xMm + x, y: part.yMm - heightMm / 2, width: widthMm, height: heightMm };
}

export function unionBox(boxes: readonly Box[]): Box | null {
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  };
}

/** Lệch tâm dưới mức này thì coi như đã ở giữa: mở ra lưu lại không làm số nhảy. */
const CENTRED_MM = 0.05;

/** Thân gửi BE: màu gom thành ô, cả cụm dời về giữa. */
export function templateOf(
  doc: TextDoc,
  kit: TextKit,
): { colours: string[]; parts: LibraryTextPart[] } {
  const colours = coloursOf(doc);
  const box = unionBox(doc.parts.map((part) => partBox(part, kit)));
  const off = box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : { x: 0, y: 0 };
  const shift = {
    x: Math.abs(off.x) > CENTRED_MM ? off.x : 0,
    y: Math.abs(off.y) > CENTRED_MM ? off.y : 0,
  };
  return {
    colours,
    parts: doc.parts.map(({ id: _id, color, outline, xMm, yMm, ...part }) => ({
      ...part,
      slot: colours.indexOf(color),
      ...(outline
        ? { outline: { slot: colours.indexOf(outline.color), widthMm: outline.widthMm } }
        : {}),
      xMm: roundMm(xMm - shift.x),
      yMm: roundMm(yMm - shift.y),
    })),
  };
}
