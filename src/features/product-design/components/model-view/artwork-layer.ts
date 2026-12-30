/**
 * The customer's artwork on the model: a see-through picture over the file's own print mesh, so the product's stock
 * (kraft, clear PET…) shows wherever nothing is printed, as it will on the product.
 */
import {
  AddEquation,
  CustomBlending,
  MeshBasicMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
} from "three";

import { OVER_THE_WALL } from "./print-view";

import type { ArtworkPictures } from "../../artwork/read-artwork";
import type { PrintLayer } from "./print-view";

export const artworkLayer = (pictures: ArtworkPictures): PrintLayer => ({
  paint: ({ code }) => pictures.get(code) ?? null,
  material: (map) => {
    // Colours multiplied by their coverage, blended as a canvas blends them: a see-through element looks as it does on the
    // flat sheet, and an edge has no dark fringe. Unlit and not tone-mapped: the colour is the file's own.
    map.premultiplyAlpha = true;
    return new MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      ...OVER_THE_WALL,
    });
  },
  replacesPart: false,
  ownsPictures: false,
});
