/**
 * The customer's artwork on the model: a see-through picture over the file's own print mesh, so the product's stock
 * (kraft, clear PET…) shows wherever nothing is printed, as it will on the product.
 */
import {
  AddEquation,
  CustomBlending,
  MeshBasicMaterial,
  NoColorSpace,
  OneFactor,
  OneMinusSrcAlphaFactor,
} from "three";

import { OVER_THE_WALL } from "./print-view";

import type { ArtworkPictures } from "../../artwork/read-artwork";
import type { PrintLayer } from "./print-view";

/**
 * The shader without its last step, linear light to screen colours. The picture goes in as it is (`NoColorSpace`) and
 * comes out as it is. Converted, the half-covered pixels of an edge were averaged in linear light but laid on the stock
 * in screen colours, and every shape had a light rim on a stock that is not white.
 */
export const keepFileColours = (fragmentShader: string) =>
  fragmentShader.replace("#include <colorspace_fragment>", "");

export const artworkLayer = (pictures: ArtworkPictures): PrintLayer => ({
  paint: ({ code }) => pictures.get(code) ?? null,
  material: (map) => {
    // Colours multiplied by their coverage, blended as a canvas blends them: a see-through element looks as it does on the
    // flat sheet, and an edge has no dark fringe. Unlit and not tone-mapped: the colour is the file's own.
    map.premultiplyAlpha = true;
    map.colorSpace = NoColorSpace;
    const material = new MeshBasicMaterial({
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
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = keepFileColours(shader.fragmentShader);
    };
    return material;
  },
  replacesPart: false,
  ownsPictures: false,
});
