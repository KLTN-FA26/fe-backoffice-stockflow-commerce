/** Các thao tác của màn soạn trên `TextDoc`. Hàm thuần: nhận bản cũ, trả bản mới. */

import { TEXT_TEMPLATE_LIMITS as LIMITS } from "@/constants";

import { clamp, coloursOf, partBox, roundMm, unionBox } from "./text-doc";
import { lettersOf } from "./text-layout";

import type { TextFonts } from "./fonts";
import type { DocPart, TextDoc, TextKit } from "./text-doc";

export const changePart = (
  doc: TextDoc,
  id: string,
  change: (part: DocPart) => DocPart,
): TextDoc => ({
  ...doc,
  parts: doc.parts.map((part) => (part.id === id ? change(part) : part)),
});

export const movePart = (doc: TextDoc, id: string, dx: number, dy: number): TextDoc =>
  changePart(doc, id, (part) => ({
    ...part,
    xMm: roundMm(clamp(part.xMm + dx, LIMITS.positionMm)),
    yMm: roundMm(clamp(part.yMm + dy, LIMITS.positionMm)),
  }));

/** Phông không có mặt chữ đậm / nghiêng thì bỏ đậm / nghiêng, nếu không trình duyệt tự bôi và BE từ chối (BR-28). */
export const setFont = (doc: TextDoc, id: string, fontCode: string, fonts: TextFonts): TextDoc =>
  changePart(doc, id, (part) => ({
    ...part,
    fontCode,
    bold: part.bold && (fonts[fontCode]?.bold ?? false),
    italic: part.italic && (fonts[fontCode]?.italic ?? false),
  }));

/** Đổi lề mà chữ đứng yên: `xMm` chuyển sang mép tương ứng của khung hiện tại. */
export function setAlign(doc: TextDoc, id: string, align: DocPart["align"], kit: TextKit): TextDoc {
  return changePart(doc, id, (part) => {
    const box = partBox(part, kit);
    const xMm = { left: box.x, center: box.x + box.width / 2, right: box.x + box.width }[align];
    return { ...part, align, xMm: roundMm(xMm) };
  });
}

/** Đổi cỡ quanh tâm khung (kéo góc). */
export function scalePart(doc: TextDoc, id: string, factor: number, kit: TextKit): TextDoc {
  return changePart(doc, id, (part) => {
    const sizePt = Math.round(clamp(part.sizePt * factor, LIMITS.sizePt) * 10) / 10;
    const before = partBox(part, kit);
    const after = partBox({ ...part, sizePt }, kit);
    const side = { left: -1, center: 0, right: 1 }[part.align];
    return { ...part, sizePt, xMm: roundMm(part.xMm + (side * (after.width - before.width)) / 2) };
  });
}

/** Phần mới nằm dưới cụm đang có, màu theo mẫu. */
export function addPart(doc: TextDoc, id: string, content: string, kit: TextKit): TextDoc {
  const part: DocPart = {
    id,
    content,
    ...LIMITS.newPart,
    color: coloursOf(doc)[0] ?? LIMITS.newColour,
    outline: null,
    xMm: 0,
    yMm: 0,
  };
  const box = unionBox(doc.parts.map((each) => partBox(each, kit)));
  if (!box) return { ...doc, parts: [part] };
  const own = partBox(part, kit);
  const placed = {
    ...part,
    xMm: roundMm(box.x + box.width / 2),
    yMm: roundMm(box.y + box.height + own.height / 2),
  };
  return { ...doc, parts: [...doc.parts, placed] };
}

export const removePart = (doc: TextDoc, id: string): TextDoc => ({
  ...doc,
  parts: doc.parts.filter((part) => part.id !== id),
});

export function duplicatePart(doc: TextDoc, id: string, copyId: string): TextDoc {
  const parts = doc.parts.flatMap((part) =>
    part.id === id
      ? [part, { ...part, id: copyId, xMm: roundMm(part.xMm + 3), yMm: roundMm(part.yMm + 3) }]
      : [part],
  );
  return { ...doc, parts };
}

/** Lên / xuống một lớp; phần sau vẽ đè phần trước. */
export function restackPart(doc: TextDoc, id: string, step: 1 | -1): TextDoc {
  const from = doc.parts.findIndex((part) => part.id === id);
  const other = doc.parts[from + step];
  const part = doc.parts[from];
  if (!part || !other) return doc;
  const parts = [...doc.parts];
  parts[from] = other;
  parts[from + step] = part;
  return { ...doc, parts };
}

/**
 * Tách một phần thành từng chữ cái, mỗi chữ đứng đúng chỗ cũ, để tô mỗi chữ một màu. Trả `null` khi tách ra thì mẫu quá
 * số phần cho phép.
 */
export function splitPart(
  doc: TextDoc,
  id: string,
  kit: TextKit,
  newId: () => string,
): { doc: TextDoc; ids: string[] } | null {
  const part = doc.parts.find((each) => each.id === id);
  if (!part) return null;
  const box = partBox(part, kit);
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const letters = lettersOf(part, kit.fonts, kit.measure).map(({ text, xMm, yMm }): DocPart => ({
    ...part,
    id: newId(),
    content: text,
    align: "left",
    letterSpacingEm: 0,
    xMm: roundMm(centre.x + xMm),
    yMm: roundMm(centre.y + yMm),
  }));
  if (doc.parts.length - 1 + letters.length > LIMITS.maxParts) return null;
  return {
    doc: { ...doc, parts: doc.parts.flatMap((each) => (each.id === id ? letters : [each])) },
    ids: letters.map((letter) => letter.id),
  };
}
