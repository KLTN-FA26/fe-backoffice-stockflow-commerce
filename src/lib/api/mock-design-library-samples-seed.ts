/** Dữ liệu giả của tab Mẫu: đủ năm kiểu bố cục, đủ hai trạng thái. Hình là các ô vuông như phần còn lại của kho giả. */

import { squares, uuid } from "./mock-design-library-seed";

import type {
  DesignLibraryStatus,
  SampleColour,
  SampleFamily,
  SampleInk,
  SampleLayout,
  SampleRole,
} from "@/constants";
import type { MockLibraryDrawing } from "./mock-design-library-seed";

export type MockSampleDrawing = Omit<MockLibraryDrawing, "colours">;
export interface MockSamplePiece {
  role: SampleRole;
  name: string;
  inks: SampleInk[];
  drawingKey?: string;
  text?: unknown;
  width?: number;
  height?: number;
  room?: unknown;
}
export interface MockSample {
  id: string;
  name: string;
  layout: SampleLayout;
  placements: Partial<Record<SampleFamily, number>>;
  colours: Record<SampleColour, string>;
  pieces: MockSamplePiece[];
  status: DesignLibraryStatus;
  version: number;
  lastModifiedAt: string;
  [field: string]: unknown;
}

const PALETTES: readonly Record<SampleColour, string>[] = [
  { A: "#C8472F", B: "#27406B", C: "#E7A33A", D: "#1F5B49" },
  { A: "#2F6B3A", B: "#1D3B25", C: "#A9CF7A", D: "#C9A227" },
];
const INKS: SampleInk[] = ["A", "C"];
const key = (n: number) => String(n).padStart(64, "0");

export const seedSampleDrawings = (): MockSampleDrawing[] =>
  [1, 2, 3, 4, 5].map((n) => {
    const { colours: _colours, ...drawing } = squares(["#000001", "#000002"], key(n));
    return drawing;
  });

const drawn = (role: SampleRole, name: string, n: number, room?: unknown): MockSamplePiece => ({
  role,
  name,
  inks: [...INKS],
  drawingKey: key(n),
  width: 1000,
  height: 1000,
  ...(room ? { room } : {}),
});
const ROOM = { width: 0.7, height: 0.5, bulge: 2.6 };

const SEED: readonly [
  string,
  SampleLayout,
  Partial<Record<SampleFamily, number>>,
  MockSamplePiece[],
  Record<string, unknown>?,
][] = [
  [
    "Cắt giấy",
    "LABEL",
    { CUP: 20, BOWL: 20, BAG: 30 },
    [drawn("GROUND", "Cắt giấy", 1), drawn("FRAME", "Khung cắt giấy", 2, ROOM)],
    { labelStyle: "ROUND", labelFill: "PAPER", labelLine: "B" },
  ],
  ["Vòng hoa", "RING", { CUP: 10, BOX: 10 }, [drawn("RING", "Vòng hoa", 3, ROOM)]],
  ["Dãy ly", "STAND", { CUP: 30, BAG: 10 }, [drawn("STAND", "Ly cà phê", 4)], { spaced: true }],
  ["Khối hình", "BAND", { BOX: 20 }, [drawn("BAND", "Dải khối", 5), drawn("GROUND", "Khối", 1)]],
  ["Chỉ tên quán", "WORDS", { CUP: 40, BOWL: 10, BOX: 30, BAG: 20 }, []],
];

export const seedSamples = (): MockSample[] =>
  SEED.map(([name, layout, placements, pieces, own], i) => ({
    id: uuid(7, i + 1),
    name,
    layout,
    placements,
    colours: { ...(PALETTES[i % PALETTES.length] ?? { A: "", B: "", C: "", D: "" }) },
    face: "slab",
    nameInk: "B",
    lineInk: "B",
    spaced: false,
    saySmall: false,
    ...own,
    pieces,
    status: i === SEED.length - 1 ? "INACTIVE" : "ACTIVE",
    version: 0,
    lastModifiedAt: `2026-12-${String(20 + i)}T03:00:00Z`,
  }));
