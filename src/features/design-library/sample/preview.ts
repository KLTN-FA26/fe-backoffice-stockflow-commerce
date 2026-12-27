/**
 * Lời trao đổi với trang vẽ thử của trang khách (`/xem-thu-mau`; docs 12 §4.13): gửi mẫu sang, nhận về mỗi loại sản phẩm
 * một hình. Hai bên cùng `SAMPLE_PREVIEW_PROTOCOL`; đổi một bên thì đổi cả `schemas-sample-preview.ts` bên trang khách.
 */

import { z } from "zod";

import { LIBRARY_SAMPLE_LABELS as S, SAMPLE_FAMILIES } from "@/constants";

import { sampleBodyOf } from "./sample-body";
import { piecesUsed } from "./sample-doc";

import type { SampleDrawing } from "@/features/design-library/types";
import type { DocPiece, SampleDoc } from "./sample-doc";

const SAMPLE_PREVIEW_PROTOCOL = 1;

const pictureSchema = z.object({
  product: z.enum(SAMPLE_FAMILIES),
  image: z.instanceof(Blob).optional(),
  reason: z.enum(["FAMILY", "NO_ROOM"]).optional(),
});
export const previewAnswerSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("sample-preview:ready"),
    protocol: z.literal(SAMPLE_PREVIEW_PROTOCOL),
  }),
  z.object({
    type: z.literal("sample-preview:drawn"),
    requestId: z.string(),
    pictures: z.array(pictureSchema),
  }),
  z.object({ type: z.literal("sample-preview:failed"), requestId: z.string() }),
]);
export type PreviewPicture = z.infer<typeof pictureSchema>;

/** Hình vừa chọn trong kho chưa có khoá của BE: mượn id của nó, dài đủ như một khoá. */
const itemKey = (id: string) => id.replaceAll("-", "").toLowerCase().padStart(64, "0");

/** Khoá các hình mẫu đang giữ mà bản soạn cần đọc nét. */
export const keptKeys = (pieces: readonly DocPiece[]): string[] =>
  pieces.flatMap(({ source }) => (source.kind === "kept" ? [source.drawingKey] : []));

/** Mẫu đang soạn, đúng dạng studio đọc, kèm nét của mọi hình trong đó. */
export function previewOf(
  doc: SampleDoc,
  drawings: ReadonlyMap<string, SampleDrawing>,
  oneInk: boolean,
) {
  const outlines: Record<string, Pick<SampleDrawing, "width" | "height" | "shapes">> = {};
  const pieces = piecesUsed(doc).map(({ role, name, inks, room, source }) => {
    const own = { role, name: name || S.tab, inks, ...(room ? { room } : {}) };
    if (source.kind === "text") return { ...own, text: source.text };
    const drawingKey = source.kind === "item" ? itemKey(source.item.id) : source.drawingKey;
    const drawing = source.kind === "item" ? source.item : drawings.get(source.drawingKey);
    if (drawing) {
      const { width, height, shapes } = drawing;
      outlines[drawingKey] = { width, height, shapes };
    }
    const { width, height } = source.kind === "item" ? source.item : source;
    return { ...own, drawingKey, width, height };
  });
  return {
    type: "sample-preview:draw" as const,
    sample: { ...sampleBodyOf(doc), id: "draft", name: doc.name.trim() || S.tab, pieces },
    drawings: outlines,
    words: S.previewWords,
    oneInk,
  };
}
export type PreviewRequest = ReturnType<typeof previewOf>;
