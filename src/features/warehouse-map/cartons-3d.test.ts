import { describe, expect, it } from "vitest";

import { beBinPackingSchema } from "@/lib/domain/bin-packing";

import { LAYOUT } from "./__fixtures__/layout";
import { levelFloorY } from "./rack-3d";
import {
  overviewPose,
  packedCartonParts,
  packingGaps,
  shelfFocusPose,
  stockByLocation,
} from "./cartons-3d";

import type { BinPacking } from "@/lib/domain/bin-packing";

const [A01] = LAYOUT.shelves;
if (!A01) throw new Error("fixture thiếu kệ A01");
const BIN_A = "HCM-A01-1-A";
const NORTH = { north: true, east: false, south: false, west: false };

/** Kệ A01: x 5..15, z 5..6.2 (mặt lấy hàng nam, z lớn); ô A tầng 1: x 0..5 m, sâu 1.2 m, PALLET. */
function packing(
  placed: { lpn: string; x: number; y: number; z: number; w?: number; l?: number; h?: number }[],
  extra: Partial<BinPacking> = {},
): Map<string, BinPacking> {
  const bin = beBinPackingSchema.parse({
    locationCode: BIN_A,
    widthM: 5,
    lengthM: 1.2,
    heightM: 1.4,
    drawable: true,
    fits: true,
    placed: placed.map((c) => ({
      lpn: c.lpn,
      sku: "SKU-1",
      kind: "STANDING",
      xMm: c.x,
      yMm: c.y,
      zMm: c.z,
      widthMm: c.w ?? 600,
      lengthMm: c.l ?? 400,
      heightMm: c.h ?? 300,
      turned: false,
    })),
  });
  return new Map([[BIN_A, { ...bin, ...extra }]]);
}

describe("stockByLocation — tồn theo vị trí", () => {
  it("cộng các dòng cùng vị trí; dòng ẩn số lượng (đang kiểm kê) → null", () => {
    const totals = stockByLocation([
      { locationCode: BIN_A, sku: "SOFA-1", onHand: 10 },
      { locationCode: BIN_A, sku: "SOFA-2", onHand: 5 },
      { locationCode: "HCM-A01-2-A", sku: "SOFA-3", onHand: null },
      { locationCode: "HCM-A01-2-A", sku: "SOFA-4", onHand: 4 },
    ]);
    expect(totals.get(BIN_A)).toBe(15);
    expect(totals.get("HCM-A01-2-A")).toBeNull();
  });
});

describe("packedCartonParts — thùng thật từ xếp thử của BE (owner 2026-12-05)", () => {
  it("không có dữ liệu ô → không có thùng (không bịa)", () => {
    expect(packedCartonParts(A01, new Map())).toEqual([]);
  });

  it("đúng số thùng, đúng cỡ mm → m, mang LPN thật", () => {
    const parts = packedCartonParts(
      A01,
      packing([
        { lpn: "LPN-1", x: 10, y: 10, z: 0 },
        { lpn: "LPN-2", x: 620, y: 10, z: 0, w: 500, l: 350, h: 250 },
      ]),
    );
    expect(parts.map((p) => p.lpn)).toEqual(["LPN-1", "LPN-2"]);
    expect(parts[0]?.size).toEqual([0.6, 0.3, 0.4]);
    expect(parts[1]?.size).toEqual([0.5, 0.25, 0.35]);
  });

  it("gốc BE = góc trước-trái sàn ô: x dọc kệ, y sâu vào (xa mặt nam), z lên từ đáy khối bin", () => {
    const [origin] = packedCartonParts(A01, packing([{ lpn: "O", x: 0, y: 0, z: 0 }]));
    // trái = x nhỏ; trước = mặt nam = z lớn (5 + 1.2); đáy thùng ở đáy khối bin, tầng sát sàn hở chân
    expect(origin?.position[0]).toBeCloseTo(5 + 0.3);
    expect(origin?.position[2]).toBeCloseTo(6.2 - 0.2);
    const lowest = A01.levels[0];
    if (!lowest) throw new Error("fixture cần tầng 1");
    // Đáy ô = mặt đặt hàng của tầng (tầng sát sàn nhấc khỏi đất)
    const floor = levelFloorY(A01, lowest);
    expect(origin?.position[1]).toBeCloseTo(floor + 0.15);
    const [moved] = packedCartonParts(A01, packing([{ lpn: "M", x: 1000, y: 500, z: 300 }]));
    expect(moved?.position[0]).toBeCloseTo(5 + 1 + 0.3);
    expect(moved?.position[2]).toBeCloseTo(6.2 - 0.5 - 0.2);
    expect(moved?.position[1]).toBeCloseTo(floor + 0.3 + 0.15);
  });

  it("kệ chỉ mở mặt bắc: trước = bắc, trái của người nhìn = x lớn; tem quay ra lối", () => {
    const north = { ...A01, pickFaces: NORTH };
    const [origin] = packedCartonParts(north, packing([{ lpn: "O", x: 0, y: 0, z: 0 }]));
    expect(origin?.position[0]).toBeCloseTo(5 + 5 - 0.3);
    expect(origin?.position[2]).toBeCloseTo(5 + 0.2);
    expect(Math.abs((origin?.yaw ?? 0) - Math.PI)).toBeLessThan(1e-9);
    for (const { yaw } of packedCartonParts(A01, packing([{ lpn: "S", x: 0, y: 0, z: 0 }])))
      expect(Math.abs(yaw)).toBeLessThan(1e-9);
  });

  it("kệ xoay: thùng vẫn nằm trong mặt bằng của ô; vẽ lại y hệt", () => {
    const turned = { ...A01, footprint: { ...A01.footprint, rotation: 90 } };
    const data = packing([
      { lpn: "A", x: 0, y: 0, z: 0 },
      { lpn: "B", x: 4390, y: 790, z: 0 },
    ]);
    expect(packedCartonParts(turned, data)).toEqual(packedCartonParts(turned, data));
    const straight = packedCartonParts(A01, data);
    const rotated = packedCartonParts(turned, data);
    // cùng khoảng cách giữa hai thùng dù kệ xoay
    const gap = (ps: typeof straight) =>
      Math.hypot(
        (ps[0]?.position[0] ?? 0) - (ps[1]?.position[0] ?? 0),
        (ps[0]?.position[2] ?? 0) - (ps[1]?.position[2] ?? 0),
      );
    expect(gap(rotated)).toBeCloseTo(gap(straight));
  });

  it("ô đang kiểm kê mù hoặc không vẽ được → không có thùng; được đếm để báo", () => {
    const counted = packing([], { countHidden: true });
    expect(packedCartonParts(A01, counted)).toEqual([]);
    expect(packingGaps(counted)).toEqual({ countedBins: 1, undrawableBins: 0, undrawnCartons: 0 });
    const undrawable = packing([{ lpn: "X", x: 0, y: 0, z: 0 }], { drawable: false });
    expect(packedCartonParts(A01, undrawable)).toEqual([]);
    expect(packingGaps(undrawable).undrawableBins).toBe(1);
    const left = packing([], {
      left: [{ lpn: "L", sku: "S", kind: "STANDING", reason: "NO_SPACE" }],
    });
    expect(packingGaps(left).undrawnCartons).toBe(1);
  });
});

describe("đích camera", () => {
  it("bay tới kệ: camera đứng phía mặt lấy hàng (nam), nhìn vào giữa kệ", () => {
    const { position, target } = shelfFocusPose(A01);
    expect(target[0]).toBeCloseTo(10);
    expect(target[2]).toBeCloseTo(5.6);
    expect(position[2]).toBeGreaterThan(target[2]);
    expect(position[1]).toBeGreaterThan(target[1]);
  });

  it("kệ chỉ mở mặt bắc → camera đứng phía bắc", () => {
    const north = { ...A01, pickFaces: { north: true, east: false, south: false, west: false } };
    const { position, target } = shelfFocusPose(north);
    expect(position[2]).toBeLessThan(target[2]);
  });

  it("toàn cảnh nhìn vào giữa kho", () => {
    expect(overviewPose(60, 40).target).toEqual([30, 0, 20]);
  });
});
