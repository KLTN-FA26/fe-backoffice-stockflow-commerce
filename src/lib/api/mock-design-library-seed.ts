/** Dữ liệu giả của kho mẫu: 18 nhóm như migration V20270422000600 và V20270424000100, 6 mẫu nền / hình
 * đủ hai trạng thái, 1–4 màu. Mẫu chữ ở `mock-routes-design-library-texts.ts`. */

import { DESIGN_LIBRARY_KINDS } from "@/constants";

import type { DesignLibraryDrawingKind, DesignLibraryKind, DesignLibraryStatus } from "@/constants";

export interface MockLibraryGroup {
  id: string;
  kind: DesignLibraryKind;
  name: string;
  sortOrder: number;
  version: number;
}
export interface MockLibraryDrawing {
  key: string;
  width: number;
  height: number;
  colours: string[];
  shapes: { slot: number; rule: "nonzero" | "evenodd"; d: string }[];
}
export interface MockLibraryItem extends MockLibraryDrawing {
  id: string;
  kind: DesignLibraryDrawingKind;
  groupId: string;
  name: string;
  status: DesignLibraryStatus;
  sortOrder: number;
  sourceName: string;
  sourceSize: number;
  version: number;
  lastModifiedAt: string;
}

const GROUP_NAMES: Readonly<Record<DesignLibraryKind, readonly string[]>> = {
  BACKGROUND: [
    "Hình học",
    "Sóng và kẻ",
    "Lá và hoa",
    "Cà phê và trà",
    "Trái cây",
    "Lễ Tết và Giáng sinh",
  ],
  ELEMENT: [
    "Hình cơ bản",
    "Khung và nhãn",
    "Mũi tên",
    "Đồ uống và bánh",
    "Lá và hoa",
    "Biểu tượng liên hệ",
    "Môi trường",
  ],
  TEXT: [
    "Lời chào và cảm ơn",
    "Cà phê và trà",
    "Lễ Tết và Giáng sinh",
    "Khuyến mãi",
    "Tên quán và khẩu hiệu",
  ],
};

export const uuid = (block: number, n: number) =>
  `00000000-0000-4000-8${String(block).padStart(3, "0")}-${String(n).padStart(12, "0")}`;

export const seedGroups = (): MockLibraryGroup[] =>
  DESIGN_LIBRARY_KINDS.flatMap((kind, k) =>
    GROUP_NAMES[kind].map((name, i) => ({
      id: uuid(k + 1, i + 1),
      kind,
      name,
      sortOrder: (i + 1) * 10,
      version: 0,
    })),
  );

const box = (x: number, y: number, w: number, h: number) =>
  `M${x} ${y} L${x + w} ${y} L${x + w} ${y + h} L${x} ${y + h} Z`;

/** `n` ô vuông xếp chéo, mỗi ô một màu: đủ để thấy hình và các ô màu trong bản demo. */
export function squares(colours: readonly string[], key: string): MockLibraryDrawing {
  const side = 1000 / (colours.length * 2);
  return {
    key,
    width: 1000,
    height: 1000,
    colours: [...colours],
    shapes: colours.map((_, slot) => ({
      slot,
      rule: "nonzero" as const,
      d: box(side * (slot * 2 + 0.5), side * (slot * 2 + 0.5), side, side),
    })),
  };
}

const SEED: readonly [DesignLibraryDrawingKind, number, string, DesignLibraryStatus, string[]][] = [
  ["BACKGROUND", 1, "Gạch bông", "ACTIVE", ["#1F4D3A", "#C9A227"]],
  ["BACKGROUND", 4, "Hạt cà phê", "ACTIVE", ["#4A2A1A"]],
  ["BACKGROUND", 5, "Cam chanh", "INACTIVE", ["#E8792B", "#9DBF5A", "#F4D35E"]],
  ["ELEMENT", 1, "Ngôi sao", "ACTIVE", ["#1D1D1B"]],
  ["ELEMENT", 5, "Mầm cây", "ACTIVE", ["#1F6B45", "#9DBF5A"]],
  ["ELEMENT", 2, "Tem ruy băng", "INACTIVE", ["#1E3F66", "#FFFFFF", "#C9A227", "#B23A48"]],
];

export const seedItems = (): MockLibraryItem[] =>
  SEED.map(([kind, group, name, status, colours], i) => ({
    ...squares(colours, `mock-drawing-${i + 1}`),
    id: uuid(9, i + 1),
    kind,
    groupId: uuid(kind === "BACKGROUND" ? 1 : 2, group),
    name,
    status,
    sortOrder: (i + 1) * 10,
    sourceName: `mau-${i + 1}.svg`,
    sourceSize: 2_048,
    version: 0,
    lastModifiedAt: `2026-12-${String(15 + i)}T03:00:00Z`,
  }));
