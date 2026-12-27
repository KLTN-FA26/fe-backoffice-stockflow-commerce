/** Bản đang soạn của một mẫu ghép, và thân gửi BE (docs 12 §4.13, BR-30). Hàm thuần. */

import {
  LIBRARY_SAMPLE_LABELS,
  SAMPLE_COLOURS,
  SAMPLE_FAMILIES,
  SAMPLE_LAYOUT_ROLES,
  SAMPLE_LIMITS as LIMITS,
  SAMPLE_ROLES_WITH_ROOM,
} from "@/constants";

import { contrast } from "./contrast";

import type {
  SampleColour,
  SampleFace,
  SampleFamily,
  SampleInk,
  SampleLabelStyle,
  SampleLayout,
  SampleRole,
} from "@/constants";
import type {
  LibraryItem,
  LibrarySample,
  LibrarySamplePiece,
  LibraryText,
  SampleRoom,
} from "@/features/design-library/types";

type WordedPiece = Extract<LibrarySamplePiece, { text: unknown }>;
/** Phần lấy từ đâu: hình vừa chọn trong kho, hình mẫu nào đó đang giữ, hoặc bản sao một mẫu chữ. */
export type PieceSource =
  | {
      kind: "item";
      item: Pick<LibraryItem, "id" | "width" | "height" | "shapes" | "colours">;
    }
  | { kind: "kept"; drawingKey: string; width: number; height: number }
  | { kind: "text"; text: WordedPiece["text"] };

export interface DocPiece {
  id: string;
  role: SampleRole;
  name: string;
  inks: SampleInk[];
  room: SampleRoom | null;
  source: PieceSource;
}
export interface SampleDoc {
  name: string;
  layout: SampleLayout;
  placements: Partial<Record<SampleFamily, number>>;
  colours: Record<SampleColour, string>;
  face: SampleFace;
  nameInk: SampleInk;
  lineInk: SampleInk;
  labelStyle: SampleLabelStyle;
  labelFill: SampleInk;
  labelLine: SampleInk;
  spaced: boolean;
  saySmall: boolean;
  /** Đổi kiểu bố cục thì phần không dùng nữa vẫn nằm đây (đổi lại là có), nhưng không gửi đi: `piecesUsed`. */
  pieces: readonly DocPiece[];
}

export const EMPTY_SAMPLE: SampleDoc = {
  name: "",
  layout: "LABEL",
  placements: {},
  colours: { ...LIMITS.newColours },
  face: "slab",
  nameInk: "B",
  lineInk: "B",
  labelStyle: "ROUND",
  labelFill: "PAPER",
  labelLine: "B",
  spaced: false,
  saySmall: false,
  pieces: [],
};

export const sourceOf = (piece: LibrarySamplePiece): PieceSource =>
  "text" in piece
    ? { kind: "text", text: piece.text }
    : {
        kind: "kept",
        drawingKey: piece.drawingKey,
        width: piece.width,
        height: piece.height,
      };
export const pieceOf = (piece: LibrarySamplePiece): DocPiece => ({
  id: crypto.randomUUID(),
  role: piece.role,
  name: piece.name,
  inks: [...piece.inks],
  room: piece.room ?? null,
  source: sourceOf(piece),
});

export function sampleDocOf(sample: LibrarySample): SampleDoc {
  const { name, layout, face, nameInk, lineInk, spaced, saySmall, colours } = sample;
  return {
    name,
    layout,
    placements: Object.fromEntries(
      SAMPLE_FAMILIES.flatMap((family) => {
        const at = sample.placements[family];
        return typeof at === "number" ? [[family, at]] : [];
      }),
    ),
    colours: { ...colours },
    face,
    nameInk,
    lineInk,
    labelStyle: sample.labelStyle ?? EMPTY_SAMPLE.labelStyle,
    labelFill: sample.labelFill ?? EMPTY_SAMPLE.labelFill,
    labelLine: sample.labelLine ?? EMPTY_SAMPLE.labelLine,
    spaced,
    saySmall,
    pieces: sample.pieces.map(pieceOf),
  };
}

/** Bản sao chưa lưu của một mẫu: chỉ khác tên. */
export const copyDocOf = (sample: LibrarySample): SampleDoc => ({
  ...sampleDocOf(sample),
  name: LIBRARY_SAMPLE_LABELS.copyOf(sample.name).slice(0, LIMITS.nameMax),
});

export const hasRoom = (role: SampleRole): boolean => SAMPLE_ROLES_WITH_ROOM.includes(role);

/** Các phần kiểu bố cục đang chọn dùng tới, đúng thứ tự: cùng một vai thì phần đứng trước được studio ưu tiên. */
export const piecesUsed = ({ layout, pieces }: SampleDoc): DocPiece[] =>
  pieces.filter((piece) => SAMPLE_LAYOUT_ROLES[layout].some(({ role }) => role === piece.role));

const WHITE = "#FFFFFF";
/**
 * Màu trong file thành vai màu; trắng là để trống lộ nền. Màu đậm nhất nhận vai chữ để tên quán đọc được khi lấy màu
 * gốc của hình (BR-30), các màu còn lại theo thứ tự. Hình một màu thì là màu chính. Người soạn đổi lại được.
 */
export function inksFor(colours: readonly string[]): SampleInk[] {
  const own = colours.map((colour) => colour.toUpperCase());
  const [first, ...rest] = own.filter((colour) => colour !== WHITE);
  const darkest = rest.reduce(
    (dark, colour) => (contrast(colour, WHITE) > contrast(dark, WHITE) ? colour : dark),
    first ?? WHITE,
  );
  const letters = rest.length ? own.indexOf(darkest) : -1;
  const others = SAMPLE_COLOURS.filter((colour) => colour !== "B");
  let next = 0;
  return own.map((colour, i) => {
    if (colour === WHITE) return "PAPER";
    return i === letters ? "B" : (others[next++ % others.length] ?? "A");
  });
}

/** Phần mới từ một nền, hình hoặc mẫu chữ của kho. */
export function pieceFrom(role: SampleRole, row: LibraryItem | LibraryText): DocPiece {
  const { id, name, colours } = row;
  const source: PieceSource =
    row.kind === "TEXT"
      ? { kind: "text", text: { colours, parts: row.parts } }
      : {
          kind: "item",
          item: { id, width: row.width, height: row.height, shapes: row.shapes, colours },
        };
  return {
    id: crypto.randomUUID(),
    role,
    name,
    inks: inksFor(colours),
    room: hasRoom(role) ? { ...LIMITS.newRoom } : null,
    source,
  };
}

/** Bốn màu của mẫu lấy theo màu gốc của hình vừa chọn; vai không có trong hình giữ màu cũ. */
export function coloursOfPiece(doc: SampleDoc, piece: DocPiece): SampleDoc["colours"] {
  const own =
    piece.source.kind === "item"
      ? piece.source.item.colours
      : piece.source.kind === "text"
        ? piece.source.text.colours
        : [];
  const next = { ...doc.colours };
  // Nhiều màu chung một vai thì màu đứng trước (thường là mảng lớn hơn) được lấy
  own.toReversed().forEach((colour, i) => {
    const ink = piece.inks[own.length - 1 - i];
    if (ink && ink !== "PAPER") next[ink] = colour.toUpperCase();
  });
  return next;
}

export const inkHex = (colours: SampleDoc["colours"], ink: SampleInk): string =>
  ink === "PAPER" ? WHITE : colours[ink];

/** Câu trang trí là hình: chọn được to như tên quán hay nhỏ. */
export const isDrawnSay = ({ role, source }: DocPiece): boolean =>
  role === "SAY" && source.kind !== "text";
