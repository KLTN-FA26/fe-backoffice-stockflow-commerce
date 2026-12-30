// Ported from stockflow-storefront src/features/product-design/engine/surfaces/types.ts
// and engine/geometry/types.ts (`PointMm`, `RectMm`, `PathCmd`).
import type { CustomizationTemplate, PrintAreaCode } from "./model-types";

/** A point in document space, in millimetres. */
export type PointMm = { x: number; y: number };

/** An axis-aligned rectangle in document space, in millimetres. */
export type RectMm = { x: number; y: number; width: number; height: number };

/**
 * One command of a flat outline path (surface boundary, print area, clip).
 * `M`/`L` move and line to a point; `A` is a circular arc about (`cx`, `cy`) with radius `r`
 * from `start` to `end` (radians, `ccw` = counter-clockwise); `Z` closes the sub-path.
 */
export type PathCmd =
  | { c: "M" | "L"; x: number; y: number }
  | { c: "A"; cx: number; cy: number; r: number; start: number; end: number; ccw: boolean }
  | { c: "Z" };

/**
 * One of the two lines of the 2D template (owner decision 2026-12-01, docs 12 §4.2 b4): the
 * product's outline (a cup's whole wall, a bag's whole side) and the print area inside it.
 */
export type Guide = { kind: "product" | "area"; path: PathCmd[] };

/** A dieline point plus the direction that reads as "up" on the product there (radians). */
export type FlatPoint = PointMm & { uprightRad: number };

/** Surface coordinates in mm: `u` across the print area, `v` down from its top (spec §4.3). */
export type SurfacePoint = { u: number; v: number };

/**
 * One print area unrolled into flat coordinates. The flat origin is the top-left of `flatBounds`,
 * the product's outline: the editor and the 3D texture show all of it. The design file is the
 * print area alone (`areaBounds`): no bleed, no safe line, no glue flap — the workshop adds what
 * the press needs (docs 12 §3, BR-05).
 */
export interface PrintSurface {
  code: PrintAreaCode;
  kind: "rect" | "sector";
  flatBounds: RectMm;
  /** The print area's bounding box in flat coordinates: the design file's page for this area. */
  areaBounds: RectMm;
  uRange: [number, number];
  vRange: [number, number];
  /** The flat position of the cone's apex: set on sector (cup) surfaces only. */
  apexMm?: PointMm;
  toFlat(u: number, v: number): FlatPoint;
  fromFlat(x: number, y: number): SurfacePoint;
  /** Whether `p` lies on the print area (BE `PrintSurface.contains`). */
  contains(p: PointMm): boolean;
  /** The print area's outline. */
  outline(): PathCmd[];
  /** The product's outline: the whole cup wall, or the whole bag side. */
  productOutline(): PathCmd[];
  guides(): Guide[];
  /** Flat point → texture UV over `flatBounds` (V grows upwards, as in three.js). */
  uvOf(x: number, y: number): [number, number];
}

/**
 * How a tapered cup's artwork is laid out in the print file (kltn-docs 12 §4.2; BE `TaperedCupArtwork`): the body unrolled to
 * its fan (`FLAT_DEVELOPED`), or a rectangle as long as the cup's middle circumference (`RECT_MEDIAN`, screen and dry
 * offset printing). A straight cup, a bag and a box have one form only.
 */
export const ARTWORK_FORMS = ["FLAT_DEVELOPED", "RECT_MEDIAN"] as const;
export type ArtworkForm = (typeof ARTWORK_FORMS)[number];

/** What the surfaces are made from: the measured product, its print areas and the form of a tapered cup's artwork. */
export type SurfaceSource = Pick<CustomizationTemplate, "model" | "printAreas"> & {
  /** Left out: the body unrolled, as the print configuration screen shows it. */
  artworkForm?: ArtworkForm;
};

/** Every print surface of a template, in `printAreas` order. */
export type SurfaceSet = {
  order: PrintAreaCode[];
  byCode: Readonly<Partial<Record<PrintAreaCode, PrintSurface>>>;
};

/**
 * The print area a mesh carries the artwork of, and the surface its UVs belong to (the storefront's
 * `PrintTarget` of `viewer3d/scene-parts.ts`; named apart from the narrower `PrintTarget` of
 * `compare-template.ts`, which only reads `surface.vRange`).
 */
export type SurfaceTarget = { code: PrintAreaCode; surface: PrintSurface };
