import {
  CanvasTexture,
  CustomBlending,
  MeshBasicMaterial,
  NoColorSpace,
  OneFactor,
  ShaderLib,
  SRGBColorSpace,
} from "three";
import { describe, expect, it } from "vitest";

import { artworkLayer, keepFileColours } from "./artwork-layer";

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

  it("averages the pixels of an edge as a canvas does: no conversion on the way in or out, so no light rim", () => {
    const map = new CanvasTexture(picture);
    map.colorSpace = SRGBColorSpace;
    const material = layer.material(map);
    expect(map.colorSpace).toBe(NoColorSpace);
    expect(material.onBeforeCompile).not.toBe(new MeshBasicMaterial().onBeforeCompile);
    // The real shader of three: an upgrade that renames the step fails here, not on the screen.
    expect(ShaderLib.basic.fragmentShader).toContain("#include <colorspace_fragment>");
    expect(keepFileColours(ShaderLib.basic.fragmentShader)).not.toContain("colorspace_fragment");
  });
});
