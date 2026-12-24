/** JSON đúng như BE trả (`ItemView`, `GroupView`): mục null bị bỏ. */

import type { TextFonts } from "../text/fonts";
import type { LibraryGroup, LibraryItem, LibraryText, LibraryTextPart } from "../types";

export const GROUP_COFFEE = "0b7f2c1e-1111-4000-8000-000000000001";
export const GROUP_LEAF = "0b7f2c1e-1111-4000-8000-000000000002";
export const GROUP_ARROW = "0b7f2c1e-1111-4000-8000-000000000003";

export const DRAWING = {
  key: "a".repeat(64),
  width: 1000,
  height: 820.5,
  colours: ["#4A2A1A", "#C9A227"],
  shapes: [
    { slot: 0, rule: "evenodd" as const, d: "M0 0 L1000 0 L1000 820.5 Z" },
    { slot: 1, rule: "nonzero" as const, d: "M10 10 C20 20 30 30 40 40 Z" },
  ],
};

export function item(over: Partial<LibraryItem> = {}): LibraryItem {
  return {
    ...DRAWING,
    id: "5d0c7a52-2222-4000-8000-000000000001",
    kind: "BACKGROUND",
    groupId: GROUP_COFFEE,
    groupName: "Cà phê và trà",
    name: "Hạt cà phê",
    colourCount: 2,
    status: "ACTIVE",
    sortOrder: 10,
    sourceName: "hat-ca-phe.svg",
    sourceSize: 4096,
    version: 3,
    lastModifiedAt: "2026-12-22T03:15:00Z",
    ...over,
  };
}

const group = (over: Partial<LibraryGroup>): LibraryGroup => ({
  id: GROUP_COFFEE,
  kind: "BACKGROUND",
  name: "Cà phê và trà",
  sortOrder: 40,
  itemCount: 1,
  version: 0,
  ...over,
});
export const BACKGROUND_GROUPS = [
  group({ id: GROUP_LEAF, name: "Lá và hoa", sortOrder: 30, itemCount: 0 }),
  group({}),
];
export const ELEMENT_GROUPS = [
  group({ id: GROUP_ARROW, kind: "ELEMENT", name: "Mũi tên", sortOrder: 30, itemCount: 0 }),
];

export const svgFile = (name = "hat-ca-phe.svg", size = 0) =>
  new File([size ? new Uint8Array(size) : "<svg/>"], name, { type: "image/svg+xml" });

export const GROUP_GREETING = "0b7f2c1e-1111-4000-8000-000000000004";
export const TEXT_GROUPS = [
  group({ id: GROUP_GREETING, kind: "TEXT", name: "Lời chào và cảm ơn", sortOrder: 10 }),
];

/** Vài phông của studio, đủ ba loại: có đậm và nghiêng, chỉ đậm, không có gì. */
export const FONTS: TextFonts = {
  "be-vietnam-pro": { label: "Be Vietnam Pro", family: "Be Vietnam Pro", bold: true, italic: true },
  oswald: { label: "Oswald", family: "Oswald", bold: true, italic: false },
  lobster: { label: "Lobster", family: "Lobster", bold: false, italic: false },
};

export const part = (over: Partial<LibraryTextPart> = {}): LibraryTextPart => ({
  content: "HELLO",
  fontCode: "be-vietnam-pro",
  sizePt: 40,
  bold: true,
  italic: false,
  align: "center",
  letterSpacingEm: 0,
  lineHeight: 1,
  slot: 0,
  xMm: 0,
  yMm: 0,
  ...over,
});

/** Mẫu chữ như BE trả: không có `kind`. */
export const textRow = (
  over: Partial<Omit<LibraryText, "kind">> = {},
): Omit<LibraryText, "kind"> => ({
  id: "5d0c7a52-3333-4000-8000-000000000001",
  groupId: GROUP_GREETING,
  groupName: "Lời chào và cảm ơn",
  name: "Hello bạn",
  colours: ["#C4161C", "#1F6B45"],
  parts: [
    part({ yMm: -5.29 }),
    part({ content: "bạn", fontCode: "lobster", bold: false, sizePt: 30, slot: 1, yMm: 7.06 }),
  ],
  colourCount: 2,
  status: "INACTIVE",
  sortOrder: 10,
  version: 3,
  lastModifiedAt: "2026-12-24T03:15:00Z",
  ...over,
});
