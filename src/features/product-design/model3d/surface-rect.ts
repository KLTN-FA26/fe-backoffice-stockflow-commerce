// Ported from stockflow-storefront src/features/product-design/engine/surfaces/rect.ts
import type { PrintAreaCode } from "./model-types";
import type { PathCmd, PointMm, PrintSurface, RectMm } from "./surface-types";

export type RectSurfaceSpec = {
  code: PrintAreaCode;
  /** The print area's size. */
  widthMm: number;
  heightMm: number;
  /** The product's side the area lies on: the area spans its width, `topMm` below its top edge. */
  productHeightMm: number;
  topMm: number;
  /** `v` at the area's top edge (a cylinder cup's band starts below the rim). */
  vOffsetMm: number;
};

function rectPath({ x, y, width, height }: RectMm): PathCmd[] {
  return [
    { c: "M", x, y },
    { c: "L", x: x + width, y },
    { c: "L", x: x + width, y: y + height },
    { c: "L", x, y: y + height },
    { c: "Z" },
  ];
}

function inRect(p: PointMm, r: RectMm): boolean {
  return p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height;
}

/**
 * Rectangular surface (bag sides, cylindrical cups). The flat origin is the product side's
 * top-left; `u`/`v` are mm from the area's top-left (`v` shifted by `vOffsetMm`), upright always 0.
 */
export function createRectSurface(spec: RectSurfaceSpec): PrintSurface {
  const { widthMm: w, heightMm: h, topMm } = spec;
  const flatBounds: RectMm = { x: 0, y: 0, width: w, height: spec.productHeightMm };
  const areaBounds: RectMm = { x: 0, y: topMm, width: w, height: h };

  return {
    code: spec.code,
    kind: "rect",
    flatBounds,
    areaBounds,
    uRange: [0, w],
    vRange: [spec.vOffsetMm, spec.vOffsetMm + h],
    toFlat: (u, v) => ({ x: u, y: v - spec.vOffsetMm + topMm, uprightRad: 0 }),
    fromFlat: (x, y) => ({ u: x, v: y - topMm + spec.vOffsetMm }),
    contains: (p) => inRect(p, areaBounds),
    outline: () => rectPath(areaBounds),
    productOutline: () => rectPath(flatBounds),
    guides: () => [
      { kind: "product", path: rectPath(flatBounds) },
      { kind: "area", path: rectPath(areaBounds) },
    ],
    uvOf: (x, y) => [x / flatBounds.width, 1 - y / flatBounds.height],
  };
}
