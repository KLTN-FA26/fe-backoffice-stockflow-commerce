import { afterEach, describe, expect, it, vi } from "vitest";

import { createSurfaces } from "../../model3d/surfaces";
import { cup12oz } from "../../model3d/test-support/fixtures";
import { drawArtworkSheet } from "./artwork-sheet";

afterEach(() => vi.restoreAllMocks());

function draw(picture: HTMLCanvasElement | undefined) {
  const steps: string[] = [];
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 0,
    setTransform: () => undefined,
    beginPath: () => undefined,
    moveTo: () => undefined,
    lineTo: () => undefined,
    arc: () => undefined,
    closePath: () => undefined,
    fill: () => steps.push(`fill ${ctx.fillStyle}`),
    drawImage: () => steps.push("picture"),
    stroke: () => steps.push(`stroke ${ctx.strokeStyle}`),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
  const surface = createSurfaces({ ...cup12oz, artworkForm: "RECT_MEDIAN" }).byCode.BODY;
  if (!surface) throw new Error("no body");
  const canvas = document.createElement("canvas");
  drawArtworkSheet(canvas, surface, {
    picture,
    paper: "kraft",
    lines: { product: "grey", area: "red" },
    pxPerMm: 2,
    linePx: 3,
  });
  return { steps, canvas, surface, ctx };
}

describe("drawArtworkSheet", () => {
  it("lays the artwork on the stock's colour, then the two lines over it", () => {
    const picture = document.createElement("canvas");
    const { steps, canvas, surface, ctx } = draw(picture);
    expect(steps).toEqual(["fill kraft", "picture", "stroke grey", "stroke red"]);
    expect(canvas.width).toBe(Math.round(surface.flatBounds.width * 2));
    expect(ctx.lineWidth).toBe(1.5);
  });

  it("a face without a picture, or whose picture was freed, is the bare stock", () => {
    const freed = document.createElement("canvas");
    freed.width = 0;
    for (const picture of [undefined, freed])
      expect(draw(picture).steps).toEqual(["fill kraft", "stroke grey", "stroke red"]);
  });
});
