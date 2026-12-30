// Ported from stockflow-storefront src/features/product-design/engine/model3d/paper.ts
import { Color } from "three";

import { findPrintObjects } from "./find-print-meshes";

import type { Material, Object3D } from "three";
import type { PrintAreaCode } from "./model-types";

/** A CSS colour by print area. */
export type PaperColours = Readonly<Partial<Record<PrintAreaCode, string>>>;

const colourOf = (material: Material | undefined): string | null => {
  if (!material || !("color" in material) || !(material.color instanceof Color)) return null;
  // A see-through stock (clear PET, frosted PP) shows what is behind it, not a colour of its own.
  if (material.transparent && material.opacity < 1) return null;
  // `getHexString` answers sRGB, as a canvas paints.
  return `#${material.color.getHexString()}`;
};

/**
 * The colour of each print mesh's own material (`stock:<code>`), by print area: what the flat sheet of a design is drawn
 * on, so white artwork on brown kraft is seen there as on the model. Areas without one of their own are left out.
 */
export function paperColours(root: Object3D): PaperColours {
  const colours: Partial<Record<PrintAreaCode, string>> = {};
  for (const { printAreaCode, mesh } of findPrintObjects(root)) {
    const material = mesh?.material;
    const colour = colourOf(Array.isArray(material) ? material[0] : material);
    if (colour) colours[printAreaCode] = colour;
  }
  return colours;
}
