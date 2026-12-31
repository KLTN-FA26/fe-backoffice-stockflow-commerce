/**
 * Where a page of the design file goes on the canvas of its surface. The canvas shows the surface's whole product box
 * (`flatBounds`), as the 3D texture and the flat sheet do; the page's origin is the bottom-left of the print area's box.
 */
import { DESIGN_ARTWORK as ART } from "@/constants/numbers";

import type { PrintSurface } from "../model3d/surface-types";
import type { PageBoxMm } from "./page-fit";

const PT_PER_MM = 72 / 25.4;

export const ptToMm = (pt: number) => pt / PT_PER_MM;

export interface PagePlacement {
  /** The canvas, in pixels. */
  width: number;
  height: number;
  pxPerMm: number;
  /** pdf.js viewport scale (px per pt). */
  scale: number;
  /** Where the page's top-left corner lies on the canvas, in pixels. */
  left: number;
  top: number;
}

export function placePage(surface: PrintSurface, box: PageBoxMm): PagePlacement {
  const { flatBounds: flat, areaBounds: area } = surface;
  const pxPerMm = Math.min(ART.maxPxPerMm, ART.maxCanvasPx / Math.max(flat.width, flat.height));
  return {
    width: Math.round(flat.width * pxPerMm),
    height: Math.round(flat.height * pxPerMm),
    pxPerMm,
    scale: pxPerMm / PT_PER_MM,
    left: (area.x - flat.x + box[0]) * pxPerMm,
    // The page's top edge is `box[3]` above the area's bottom edge, which is `area.height` below its top.
    top: (area.y - flat.y - (box[3] - area.height)) * pxPerMm,
  };
}
