import { describe, expect, it } from "vitest";

import { bePickRouteSchema } from "./pick-line-schemas";
import { pickRoutePath } from "./pick-route-selectors";

const stop = (sequence: number, overrides: Record<string, unknown> = {}) => ({
  sequence,
  locationCode: `HN-A01-01-0${sequence}-A`,
  x: sequence * 2,
  y: 1,
  path: [
    { x: 0, y: 0 },
    { x: sequence * 2, y: 1 },
  ],
  lineIds: [`line-${sequence}`],
  ...overrides,
});

describe("bePickRouteSchema (BE GET /tasks/{id}/route, docs 07 BR-03.3)", () => {
  it("nhận điểm có path null và điểm chưa có trên bản đồ (x/y/path null)", () => {
    const parsed = bePickRouteSchema.parse([
      stop(1, { path: null }),
      stop(2, { x: null, y: null, path: null }),
    ]);
    expect(parsed[0]?.path).toBeNull();
    expect(parsed[1]?.x).toBeNull();
  });

  it("danh sách rỗng hợp lệ — hết dòng phải lấy, không phải lỗi", () => {
    expect(bePickRouteSchema.parse([])).toEqual([]);
  });

  it("thiếu lineIds → lỗi contract", () => {
    const { lineIds: _lineIds, ...broken } = stop(1);
    expect(bePickRouteSchema.safeParse([broken]).success).toBe(false);
  });
});

describe("pickRoutePath", () => {
  it("bỏ điểm không có toạ độ, giữ số thứ tự, điểm đầu là 'next'", () => {
    const path = pickRoutePath(
      bePickRouteSchema.parse([stop(1), stop(2, { path: null }), stop(3, { x: null, y: null })]),
    );
    expect(path.start).toBeNull();
    expect(path.stops.map((s) => [s.sequence, s.state, s.path?.length ?? null])).toEqual([
      [1, "next", 2],
      [2, "todo", null],
    ]);
  });

  it("các tầng cùng điểm đứng liền nhau → một chấm mang số điểm đầu nhóm", () => {
    const same = { x: 54.2, y: 15.4 };
    const path = pickRoutePath(
      bePickRouteSchema.parse([
        stop(1),
        stop(2, same),
        stop(3, same),
        stop(4, same),
        stop(5, { x: 54.2, y: 17.9 }),
      ]),
    );
    expect(path.stops.map((s) => s.sequence)).toEqual([1, 2, 5]);
  });

  it("điểm đầu không có toạ độ → không điểm vẽ nào là 'next'", () => {
    const path = pickRoutePath(bePickRouteSchema.parse([stop(1, { x: null }), stop(2)]));
    expect(path.stops.map((s) => s.state)).toEqual(["todo"]);
  });
});
