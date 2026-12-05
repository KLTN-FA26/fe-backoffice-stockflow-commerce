import { describe, expect, it } from "vitest";

import { LAYOUT } from "./__fixtures__/layout";
import { rackParts } from "./rack-3d";
import { faceMarks } from "./rack-faces";
import { boxOf } from "./selectors";

const [A01] = LAYOUT.shelves;
if (!A01) throw new Error("fixture thiếu kệ A01");

const OPEN = { north: true, east: true, south: true, west: true };

describe("mặt lấy hàng của kệ (docs 06 BR-08)", () => {
  it("kệ chỉ mở mặt nam → dải sàn ở nam, tấm chắn ở bắc, đông, tây", () => {
    const marks = faceMarks(A01);
    expect(marks.filter((mark) => mark.open).map((mark) => mark.face)).toEqual(["south"]);
    expect(marks.filter((mark) => !mark.open).map((mark) => mark.face)).toEqual([
      "north",
      "west",
      "east",
    ]);
  });

  it("mặt mở và mặt đóng đều là dải sàn mỏng ngoài hàng cột, chạy suốt mặt — không tấm chắn cao che kệ", () => {
    const { width, length } = A01.footprint;
    const marks = faceMarks(A01);
    const south = marks.find((mark) => mark.face === "south");
    expect(south?.box.z).toBeGreaterThan(length);
    expect(south?.box.y).toBeLessThan(0.05);
    expect(south?.box.w).toBeCloseTo(width);
    const north = marks.find((mark) => mark.face === "north");
    expect(north?.box.z).toBeLessThan(0);
    expect(north?.box.y).toBeLessThan(0.05);
    expect(north?.box.w).toBeCloseTo(width);
  });

  it("đủ bốn mặt lấy hàng → bốn dải sàn, không tấm chắn", () => {
    const parts = rackParts({ ...A01, pickFaces: OPEN });
    expect(parts.filter((part) => part.kind === "pickFace")).toHaveLength(4);
    expect(parts.filter((part) => part.kind === "closedFace")).toHaveLength(0);
  });

  it.each([0, 90, 180, 270])("xoay %i°: dải mặt đóng bám sát mặt bằng kệ như 2D", (rotation) => {
    const shelf = { ...A01, footprint: { ...A01.footprint, rotation } };
    const box = boxOf(shelf.footprint);
    for (const { position } of rackParts(shelf).filter((part) => part.kind === "closedFace")) {
      expect(position[0]).toBeGreaterThanOrEqual(box.x - 0.3);
      expect(position[0]).toBeLessThanOrEqual(box.x + box.w + 0.3);
      expect(position[2]).toBeGreaterThanOrEqual(box.y - 0.3);
      expect(position[2]).toBeLessThanOrEqual(box.y + box.h + 0.3);
    }
  });
});
