// Ported from stockflow-storefront src/features/product-design/engine/surfaces/index.ts
// and surfaces/bag.ts (`createBagSurface`).
import { createCupSurface } from "./surface-cup";
import { createRectSurface } from "./surface-rect";

import type { BagModel, PrintArea, PrintAreaCode, ProductModel } from "./model-types";
import type { ArtworkForm, PrintSurface, SurfaceSet, SurfaceSource } from "./surface-types";

/**
 * A bag side: the area spans the side's width under the top fold (BE `PrintConfigRules.bagAreas`);
 * `u = x`, `v = y` from the area's top-left. The product line is the whole side, top fold included.
 */
export function createBagSurface(model: BagModel, area: PrintArea): PrintSurface {
  return createRectSurface({
    code: area.code,
    widthMm: area.widthMm,
    heightMm: area.heightMm,
    productHeightMm: Math.max(model.heightMm, area.heightMm),
    topMm: Math.max(model.heightMm - area.heightMm, 0),
    vOffsetMm: 0,
  });
}

/** A face of a box is printed to its edges: the area is the whole face, with nothing of the product around it. */
export function createBoxSurface(area: PrintArea): PrintSurface {
  return createRectSurface({
    code: area.code,
    widthMm: area.widthMm,
    heightMm: area.heightMm,
    productHeightMm: area.heightMm,
    topMm: 0,
    vOffsetMm: 0,
  });
}

function createSurface(
  model: ProductModel,
  area: PrintArea,
  form: ArtworkForm | undefined,
): PrintSurface {
  switch (model.kind) {
    case "parametric-cup":
      return createCupSurface(model, area, form);
    case "parametric-bag":
      return createBagSurface(model, area);
    case "parametric-box":
      return createBoxSurface(area);
    case "gltf":
      throw new Error(`glTF templates are not enabled yet (print area ${area.code})`);
  }
}

/** One print surface per print area, in `printAreas` order. */
export function createSurfaces(template: SurfaceSource): SurfaceSet {
  const byCode: Partial<Record<PrintAreaCode, PrintSurface>> = {};
  for (const area of template.printAreas) {
    byCode[area.code] = createSurface(template.model, area, template.artworkForm);
  }
  return { order: template.printAreas.map((area) => area.code), byCode };
}
