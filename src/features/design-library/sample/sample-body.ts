/** Thân lưu một mẫu ghép, và bản soạn sau khi lưu (docs 12 §4.13, BR-30). Hàm thuần. */

import { SAMPLE_FAMILIES } from "@/constants";

import { hasRoom, isDrawnSay, piecesUsed, sourceOf } from "./sample-doc";

import type { LibrarySample } from "@/features/design-library/types";
import type { SampleDoc } from "./sample-doc";

/** Thân POST / PUT của BE: phần nào cũng nói mình là gì bằng đúng một cách — hình của kho, hình đang giữ, hoặc chữ. */
export function sampleBodyOf(doc: SampleDoc) {
  const isLabel = doc.layout === "LABEL";
  const pieces = piecesUsed(doc);
  return {
    name: doc.name.trim(),
    layout: doc.layout,
    // Bỏ chọn rồi chọn lại không phải là đổi: luôn một thứ tự
    placements: Object.fromEntries(
      SAMPLE_FAMILIES.flatMap((family) => {
        const at = doc.placements[family];
        return at === undefined ? [] : [[family, at]];
      }),
    ) as SampleDoc["placements"],
    colours: doc.colours,
    face: doc.face,
    nameInk: doc.nameInk,
    lineInk: doc.lineInk,
    ...(isLabel
      ? { labelStyle: doc.labelStyle, labelFill: doc.labelFill, labelLine: doc.labelLine }
      : {}),
    spaced: doc.layout === "STAND" && doc.spaced,
    saySmall: doc.saySmall && pieces.some(isDrawnSay),
    pieces: pieces.map(({ role, name, inks, room, source }) => ({
      role,
      name,
      inks,
      ...(room && hasRoom(role) ? { room } : {}),
      ...(source.kind === "item"
        ? { itemId: source.item.id }
        : source.kind === "kept"
          ? { drawingKey: source.drawingKey }
          : { text: source.text }),
    })),
  };
}
export type SampleBody = ReturnType<typeof sampleBodyOf>;

export const isSameBody = (one: SampleBody, other: SampleBody): boolean =>
  JSON.stringify(one) === JSON.stringify(other);

/**
 * Lưu xong thì mẫu có bản sao của các hình vừa chọn: từ đây bản soạn trỏ vào bản sao đó, nên lần lưu sau không chép lại
 * hình của kho (có thể đã bị sửa). `sent` là bản đã gửi; `doc` có thể đã được chỉnh tiếp trong lúc chờ.
 */
export function withKept(doc: SampleDoc, sent: SampleDoc, saved: LibrarySample): SampleDoc {
  const kept = new Map(piecesUsed(sent).map((piece, i) => [piece.id, saved.pieces[i]]));
  return {
    ...doc,
    pieces: doc.pieces.map((piece) => {
      const own = kept.get(piece.id);
      return own ? { ...piece, source: sourceOf(own) } : piece;
    }),
  };
}
