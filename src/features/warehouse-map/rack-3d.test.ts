import { describe, expect, it } from "vitest";

import { WAREHOUSE_MAP_3D as R } from "@/constants";

import { LAYOUT } from "./__fixtures__/layout";
import { bayEdges, binSpan, rackParts } from "./rack-3d";
import { boxOf, levelSpan } from "./selectors";

import type { LayoutShelf } from "./types";

const [A01] = LAYOUT.shelves;
if (!A01) throw new Error("fixture thiếu kệ A01");

const count = (shelf: LayoutShelf, kind: string) =>
  rackParts(shelf).filter((part) => part.kind === kind).length;

describe("rackParts — kệ 3D dạng khối dựng từ dữ liệu kệ", () => {
  it("ranh khoang theo mép kệ + mép bin của tầng thấp nhất", () => {
    expect(bayEdges(A01)).toEqual([0, 5, 10]);
    expect(bayEdges({ ...A01, levels: [] })).toEqual([0, 10]);
  });

  it("mỗi khung có cột trước + sau và giằng chéo; không beam, pallet hay nhãn", () => {
    // 3 khung (0, 5, 10) × 2 cột
    expect(count(A01, "upright")).toBe(6);
    // Cao 3 m (tầng 2: 1.5 + 1.4, +0.1 đỉnh cột) → 2 giằng mỗi khung
    expect(count(A01, "brace")).toBe(6);
    expect(new Set(rackParts(A01).map((part) => part.kind))).toEqual(
      new Set(["upright", "brace", "deck", "bin", "pickFace", "closedFace"]),
    );
  });

  it("mỗi bin một khối đúng chiều cao tầng, lùi vào trong mặt bằng bin, mang trạng thái (BR-16)", () => {
    const bins = rackParts(A01).filter((part) => part.kind === "bin");
    expect(bins).toHaveLength(3);
    expect(bins.map((bin) => [bin.binUsable, bin.binStatus])).toEqual([
      [true, "ACTIVE"],
      [false, "BLOCKED"],
      [true, "ACTIVE"],
    ]);
    // Mã vị trí để bấm khối bin mở chi tiết bin
    expect(bins.map((bin) => bin.binCode)).toEqual(
      A01.levels.flatMap((level) => level.bins.map((bin) => bin.locationCode)),
    );
    const allBins = A01.levels.flatMap((level) => level.bins.map((bin) => ({ level, bin })));
    bins.forEach((part, i) => {
      const entry = allBins[i];
      if (!entry) throw new Error("thiếu bin");
      const { floor, height } = binSpan(A01, entry.level);
      expect(part.size[1]).toBeCloseTo(height);
      expect(part.position[1]).toBeCloseTo(floor + height / 2);
      expect(part.size[0]).toBeCloseTo(entry.bin.footprint.width - 2 * R.binInset);
      expect(part.size[2]).toBeCloseTo(entry.bin.footprint.length - 2 * R.binInset);
    });
  });

  it("mỗi bin có tấm đáy đục phủ đủ mặt bằng bin, mặt trên trùng đáy khối bin", () => {
    const decks = rackParts(A01).filter((part) => part.kind === "deck");
    const bins = rackParts(A01).filter((part) => part.kind === "bin");
    const allBins = A01.levels.flatMap((level) => level.bins);
    expect(decks).toHaveLength(bins.length);
    decks.forEach((deck, i) => {
      const bin = bins[i];
      const footprint = allBins[i]?.footprint;
      if (!bin || !footprint) throw new Error("thiếu bin");
      expect(deck.position[1] + deck.size[1] / 2).toBeCloseTo(bin.position[1] - bin.size[1] / 2);
      expect(deck.size[0]).toBeCloseTo(footprint.width);
      expect(deck.size[2]).toBeCloseTo(footprint.length);
    });
  });

  it("tầng sát sàn hở chân floorClearance; tầng trên cao giữ đáy của nó", () => {
    const [low, high] = A01.levels;
    if (!low || !high) throw new Error("fixture cần 2 tầng");
    // Một tầng: nhấc đủ floorClearance
    expect(binSpan({ levels: [low] }, low).floor).toBeCloseTo(R.floorClearance);
    // Nhấc cả khối, giữ nguyên chiều cao: BE xếp thùng tới hết chiều cao ô
    expect(binSpan(A01, low).height).toBeCloseTo(levelSpan(low).height);
    expect(binSpan(A01, high).floor).toBeCloseTo(levelSpan(high).bottom);
  });

  it("độ nhấc không đẩy khối tầng sát sàn chạm tầng trên: còn đúng levelGap", () => {
    const [low, high] = A01.levels;
    if (!low || !high) throw new Error("fixture cần 2 tầng");
    const span = binSpan(A01, low);
    const room = levelSpan(high).bottom - levelSpan(low).bottom - levelSpan(low).height;
    expect(span.floor).toBeCloseTo(Math.min(R.floorClearance, room - R.levelGap));
    expect(span.floor + span.height).toBeLessThanOrEqual(
      levelSpan(high).bottom - R.levelGap + 1e-9,
    );
  });

  it("giữa hai tầng là khoảng trống: khối tầng dưới kết thúc trước đáy tầng trên", () => {
    const [low, high] = A01.levels.map((level) => binSpan(A01, level));
    if (!low || !high) throw new Error("fixture cần 2 tầng");
    expect(low.floor + low.height).toBeLessThan(high.floor);
  });

  it.each([0, 90, 180, 270])("xoay %i°: mọi cột nằm trong mặt bằng của kệ như 2D", (rotation) => {
    const shelf = { ...A01, footprint: { ...A01.footprint, rotation } };
    const box = boxOf(shelf.footprint);
    const uprights = rackParts(shelf).filter((part) => part.kind === "upright");
    for (const { position } of uprights) {
      const [x, , z] = position;
      expect(x).toBeGreaterThanOrEqual(box.x - 1e-9);
      expect(x).toBeLessThanOrEqual(box.x + box.w + 1e-9);
      expect(z).toBeGreaterThanOrEqual(box.y - 1e-9);
      expect(z).toBeLessThanOrEqual(box.y + box.h + 1e-9);
    }
  });

  it("kệ không tầng vẫn có khung cột ở hai đầu, không khối bin", () => {
    const empty = { ...A01, levels: [] };
    expect(count(empty, "upright")).toBe(4);
    expect(count(empty, "bin")).toBe(0);
  });
});
