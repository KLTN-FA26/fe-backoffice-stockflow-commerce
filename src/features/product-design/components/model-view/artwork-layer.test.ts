import { CanvasTexture, CustomBlending, MeshBasicMaterial, OneFactor } from "three";
import { describe, expect, it } from "vitest";

import { artworkLayer } from "./artwork-layer";

import type { PrintSurface } from "../../model3d/surface-types";

const at = (code: PrintSurface["code"]) => ({ code }) as PrintSurface;

describe("artworkLayer", () => {
  const picture = document.createElement("canvas");
  const layer = artworkLayer(new Map([["FRONT", picture]]));

  it("gives each face its own picture, and none to a face the file does not have", () => {
    expect(layer.paint(at("FRONT"), 0)).toBe(picture);
    expect(layer.paint(at("BACK"), 0)).toBeNull();
  });

  it("lets the stock show through where nothing is printed, in the file's own colours", () => {
    const map = new CanvasTexture(picture);
    const material = layer.material(map);
    expect(material).toBeInstanceOf(MeshBasicMaterial);
    expect(material).toMatchObject({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
    });
    expect(map.premultiplyAlpha).toBe(true);
    expect(layer.replacesPart).toBe(false);
  });
});
