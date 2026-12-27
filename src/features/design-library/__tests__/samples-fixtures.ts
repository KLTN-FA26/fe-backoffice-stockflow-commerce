/** Mẫu ghép đúng như BE trả (`DesignLibrarySampleResponse`): mục null bị bỏ, không có `kind`. */

import type { LibrarySample } from "../types";

export type SampleRow = Omit<LibrarySample, "kind">;
export const KEY = { ground: "a".repeat(64), frame: "b".repeat(64), wide: "c".repeat(64) };
export const SAMPLE_ID = "5a3e0000-0000-4000-8000-000000000001";

export const drawingOf = (key: string) => ({
  key,
  width: 1000,
  height: 800,
  shapes: [
    { slot: 0, rule: "nonzero" as const, d: "M0 0 L1000 0 L1000 800 Z" },
    { slot: 1, rule: "nonzero" as const, d: "M10 10 L90 10 L90 90 Z" },
  ],
});

/** Nhãn giữa nền, hai khung: chép dạng của "Cắt giấy". */
export const sampleRow = (over: Partial<SampleRow> = {}): SampleRow => ({
  id: SAMPLE_ID,
  name: "Cắt giấy",
  layout: "LABEL",
  placements: { CUP: 20, BAG: 30 },
  colours: { A: "#C8472F", B: "#27406B", C: "#E7A33A", D: "#1F5B49" },
  face: "slab",
  nameInk: "B",
  lineInk: "A",
  labelStyle: "ROUND",
  labelFill: "PAPER",
  labelLine: "B",
  spaced: false,
  saySmall: false,
  pieces: [
    {
      role: "GROUND",
      name: "Cắt giấy",
      inks: ["A", "C"],
      drawingKey: KEY.ground,
      width: 1000,
      height: 800,
    },
    {
      role: "FRAME",
      name: "Khung cắt giấy",
      inks: ["D", "PAPER"],
      drawingKey: KEY.frame,
      width: 769.2,
      height: 1000,
      room: { width: 0.71, height: 0.56, bulge: 2.6 },
    },
    {
      role: "FRAME",
      name: "Khung cắt giấy rộng",
      inks: ["D", "PAPER"],
      drawingKey: KEY.wide,
      width: 1000,
      height: 640,
      room: { width: 0.54, height: 0.57, bulge: 2.6 },
    },
  ],
  status: "ACTIVE",
  version: 3,
  lastModifiedAt: "2026-12-27T03:15:00Z",
  ...over,
});
