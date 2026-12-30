// Ported from stockflow-storefront src/features/product-design/engine/surfaces/cup.ts
// (`createCupSurface` and the sector surface; `cupSector`, `isCylindricalCup` are in cup-sector.ts).
import {
  cupSector,
  cupSlantMm,
  isCylindricalCup,
  sectorBounds,
  type CupSector,
} from "./cup-sector";
import { createRectSurface } from "./surface-rect";

import type { CupModel, PrintArea } from "./model-types";
import type { ArtworkForm, PathCmd, PointMm, PrintSurface, RectMm } from "./surface-types";

/** Sector angle `φ` (0 = straight up, −y) → `PathCmd` canvas arc angle (0 = +x, towards +y). */
const canvasAngle = (phi: number) => phi - Math.PI / 2;

/** A region in polar form about the apex: radii `inner`–`outer` over the angles `±half`. */
type Band = { inner: number; outer: number };

function createSectorSurface(area: PrintArea, s: CupSector): PrintSurface {
  const half = s.sweepRad / 2;
  const wall: Band = { inner: s.innerRadiusMm, outer: s.outerRadiusMm };
  const band: Band = { inner: s.trimInnerMm, outer: s.trimOuterMm };

  // Apex placed so the whole wall's box starts at the flat origin.
  const box = sectorBounds([wall.outer, wall.inner], -half, half);
  const cx = -box.x;
  const cy = -box.y;
  const flatBounds: RectMm = { x: 0, y: 0, width: box.width, height: box.height };
  // BE `CupGeometry.box`: the band's own box, the design file's page.
  const band0 = sectorBounds([band.outer, band.inner], -half, half);
  const areaBounds: RectMm = { ...band0, x: band0.x + cx, y: band0.y + cy };

  const at = (r: number, phi: number): PointMm => ({
    x: cx + r * Math.sin(phi),
    y: cy - r * Math.cos(phi),
  });
  const polar = (p: PointMm) => {
    const dx = p.x - cx;
    const dy = cy - p.y;
    return { r: Math.hypot(dx, dy), phi: Math.atan2(dx, dy) };
  };
  const arc = (r: number, from: number, to: number, ccw: boolean): PathCmd => ({
    c: "A",
    cx,
    cy,
    r,
    start: canvasAngle(from),
    end: canvasAngle(to),
    ccw,
  });
  const path = ({ inner, outer }: Band): PathCmd[] => [
    { c: "M", ...at(outer, -half) },
    arc(outer, -half, half, false),
    { c: "L", ...at(inner, half) },
    arc(inner, half, -half, true),
    { c: "Z" },
  ];

  return {
    code: area.code,
    kind: "sector",
    flatBounds,
    areaBounds,
    uRange: [0, s.sweepRad * s.midRadiusMm],
    vRange: [s.outerRadiusMm - s.trimOuterMm, s.outerRadiusMm - s.trimInnerMm],
    apexMm: { x: cx, y: cy },
    toFlat: (u, v) => {
      const phi = u / s.midRadiusMm - half;
      return { ...at(s.outerRadiusMm - v, phi), uprightRad: phi };
    },
    fromFlat: (x, y) => {
      const { r, phi } = polar({ x, y });
      return { u: (phi + half) * s.midRadiusMm, v: s.outerRadiusMm - r };
    },
    contains: (p) => {
      const { r, phi } = polar(p);
      return r >= band.inner && r <= band.outer && phi >= -half && phi <= half;
    },
    outline: () => path(band),
    productOutline: () => path(wall),
    guides: () => [
      { kind: "product", path: path(wall) },
      { kind: "area", path: path(band) },
    ],
    uvOf: (x, y) => [x / flatBounds.width, 1 - y / flatBounds.height],
  };
}

/**
 * The cup body's print surface. `u` is arc length at the mid radius (front of the cup at the
 * centre), `v` the distance from the rim along the slant; a near-straight wall unrolls to a rect
 * of the top circumference, and `form` lays a tapered one out as its fan or as a rect of the middle
 * circumference by the wall's length (the storefront's `createCupSurface`, BE `TaperedCupArtwork`).
 */
export function createCupSurface(
  model: CupModel,
  area: PrintArea,
  form: ArtworkForm = "FLAT_DEVELOPED",
): PrintSurface {
  if (!isCylindricalCup(model)) {
    const sector = cupSector(model);
    if (form === "FLAT_DEVELOPED") return createSectorSurface(area, sector);
    return createRectSurface({
      code: area.code,
      widthMm: sector.sweepRad * sector.midRadiusMm,
      heightMm: sector.trimOuterMm - sector.trimInnerMm,
      productHeightMm: sector.slantMm,
      topMm: model.bandTopOffsetMm,
      vOffsetMm: model.bandTopOffsetMm,
    });
  }

  const slantMm = cupSlantMm(model);
  return createRectSurface({
    code: area.code,
    widthMm: Math.PI * model.topDiameterMm,
    heightMm: slantMm - model.bandTopOffsetMm - model.bandBottomOffsetMm,
    productHeightMm: slantMm,
    topMm: model.bandTopOffsetMm,
    vOffsetMm: model.bandTopOffsetMm,
  });
}
