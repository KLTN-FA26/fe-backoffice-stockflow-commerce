/**
 * Which surfaces the pages of a customer's design file were drawn on. The file is the authority: a tapered cup's artwork
 * is a fan or a rectangle by its printing method (`ArtworkForm`), the back end leaves that form out once the template
 * stops offering the method, and a file sent before the storefront knew the rectangle is a fan whatever the method. So
 * the page's own size decides, and the form on the design is only the first one tried.
 *
 * A page of the storefront's file (`print-pdf.ts`) has the print area's box at its origin, and is one of:
 *  - the product's outline with `pageMarginMm` of white around it, a side reaching further where the bleed does; or
 *  - in files made before 2026-12-03, the print area's box and nothing else.
 */
import { DESIGN_ARTWORK as ART } from "@/constants/numbers";

import { isCylindricalCup } from "../model3d/cup-sector";
import { ARTWORK_FORMS } from "../model3d/surface-types";
import { createSurfaces } from "../model3d/surfaces";

import type {
  ArtworkForm,
  PrintSurface,
  SurfaceSet,
  SurfaceSource,
} from "../model3d/surface-types";

/** A page's visible box in millimetres `[left, bottom, right, top]`, y growing upwards as in a PDF. */
export type PageBoxMm = readonly [number, number, number, number];

const near = (a: number, b: number) => Math.abs(a - b) <= ART.pageToleranceMm;

/** Whether a page of this box can be the file of `surface`. */
export function pageFits(box: PageBoxMm, surface: PrintSurface): boolean {
  const { flatBounds: flat, areaBounds: area } = surface;
  const trim = [0, 0, area.width, area.height] as const;
  if (box.every((side, at) => near(side, trim[at] ?? 0))) return true;

  // How far each side reaches out of the print area: as drawn, and for the product's outline with its margin.
  const out = [-box[0], -box[1], box[2] - area.width, box[3] - area.height];
  const margin = ART.pageMarginMm;
  const wanted = [
    area.x - flat.x + margin,
    flat.y + flat.height - (area.y + area.height) + margin,
    flat.x + flat.width - (area.x + area.width) + margin,
    area.y - flat.y + margin,
  ];
  const further = out.filter((reach, at) => !near(reach, wanted[at] ?? 0));
  // The bleed is one figure for every side: the sides past the margin all reach as far, and no side falls short of it.
  const bleed = Math.max(0, ...further);
  return (
    bleed <= ART.maxBleedMm &&
    further.every((reach) => near(reach, bleed)) &&
    wanted.every((reach, at) => near(out[at] ?? 0, Math.max(reach, bleed)))
  );
}

/** The forms to try, the hinted one first; one only for a product whose artwork has no other. */
function formsOf(source: SurfaceSource, hint: string | null | undefined): readonly ArtworkForm[] {
  const { model } = source;
  if (model.kind !== "parametric-cup" || isCylindricalCup(model)) return ["FLAT_DEVELOPED"];
  return [...ARTWORK_FORMS].sort((a, b) => Number(b === hint) - Number(a === hint));
}

/** The template with the form the pages were drawn in, and its surfaces; `null` when the file is not of this template. */
export function surfacesOfPages(
  source: SurfaceSource,
  pages: readonly PageBoxMm[],
  hint?: string | null,
): { source: SurfaceSource; surfaces: SurfaceSet } | null {
  for (const artworkForm of formsOf(source, hint)) {
    const formed = { ...source, artworkForm };
    const surfaces = createSurfaces(formed);
    const fits =
      surfaces.order.length === pages.length &&
      surfaces.order.every((code, at) => {
        const [box, surface] = [pages[at], surfaces.byCode[code]];
        return box !== undefined && surface !== undefined && pageFits(box, surface);
      });
    if (fits) return { source: formed, surfaces };
  }
  return null;
}
