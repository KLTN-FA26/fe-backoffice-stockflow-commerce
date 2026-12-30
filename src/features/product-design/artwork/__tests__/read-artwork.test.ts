/** The reading of a design file around pdf.js: what is drawn, what is refused, and that nothing is left behind. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DESIGN_ARTWORK } from "@/constants/numbers";

import { openPdf } from "../pdf-reader";
import { ArtworkError, freeArtwork, readArtwork } from "../read-artwork";

import type { SurfaceSource } from "../../model3d/surface-types";

vi.mock("../pdf-reader");

const MM = 72 / 25.4;
const face = (code: "FRONT" | "BACK", widthMm: number) => ({
  code,
  name: code,
  xMm: 0,
  yMm: 0,
  widthMm,
  heightMm: 80,
  shape: { type: "rect" as const },
  uvMapping: { meshPart: code.toLowerCase() },
});
const BOX: SurfaceSource = {
  model: { kind: "parametric-box", widthMm: 200, depthMm: 150, heightMm: 80, material: "kraft" },
  printAreas: [face("FRONT", 200), face("BACK", 200)],
};
const PAGE = [-5, -5, 205, 85];
const BYTES = new Uint8Array([1]);
const stay = () => new AbortController().signal;

/** A PDF whose pages have the given boxes (mm); `render` stands in for the drawing of one page. */
function pdfOf(boxes: number[][], render: () => Promise<void> = async () => undefined) {
  const cancel = vi.fn();
  const renders = vi.fn((_: { canvasContext: CanvasRenderingContext2D }) => ({
    promise: render(),
    cancel,
  }));
  const setVisibility = vi.fn();
  const layers = Object.assign(
    [
      ["g1", { name: DESIGN_ARTWORK.guidesLayerName }],
      ["g2", { name: "Khác" }],
    ],
    { setVisibility },
  );
  const destroy = vi.fn(async () => undefined);
  const pdf = {
    numPages: boxes.length,
    getPage: async (n: number) => ({
      view: (boxes[n - 1] ?? []).map((mm) => mm * MM),
      getViewport: ({ scale }: { scale: number }) => ({ scale }),
      render: renders,
    }),
    getOptionalContentConfig: async () => layers,
  };
  vi.mocked(openPdf).mockResolvedValue({ promise: Promise.resolve(pdf), destroy } as never);
  const canvases = () => renders.mock.calls.map(([{ canvasContext }]) => canvasContext.canvas);
  return { cancel, renders, canvases, setVisibility, destroy };
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    const still = () => undefined;
    return {
      canvas: this,
      save: still,
      restore: still,
      setTransform: still,
      beginPath: still,
      moveTo: still,
      lineTo: still,
      closePath: still,
      fill: still,
    } as never;
  });
});
afterEach(() => vi.restoreAllMocks());

describe("readArtwork", () => {
  it("draws one transparent picture per print area, without the storefront's guide lines", async () => {
    const pdf = pdfOf([PAGE, PAGE]);
    const artwork = await readArtwork(BYTES, BOX, { signal: stay() });
    expect([...artwork.pictures.keys()]).toEqual(["FRONT", "BACK"]);
    // Handed a canvas, pdf.js draws on a context of its own that has no transparency: every bare part turns black.
    expect(pdf.renders).toHaveBeenCalledWith(
      expect.objectContaining({ canvas: null, background: "rgba(0,0,0,0)" }),
    );
    expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalledWith("2d", {
      alpha: false,
    });
    expect(pdf.setVisibility.mock.calls).toEqual([["g1", false]]);
    expect(artwork.pictures.get("FRONT")?.width).toBe(200 * DESIGN_ARTWORK.maxPxPerMm);
    expect(pdf.destroy).toHaveBeenCalledOnce();

    freeArtwork(artwork);
    expect(pdf.canvases().map((canvas) => canvas.width)).toEqual([0, 0]);
  });

  it("a file of another template is a mismatch, and is closed", async () => {
    const pdf = pdfOf([PAGE]);
    await expect(readArtwork(BYTES, BOX, { signal: stay() })).rejects.toMatchObject({
      reason: "mismatch",
    });
    expect(pdf.renders).not.toHaveBeenCalled();
    expect(pdf.destroy).toHaveBeenCalledOnce();
  });

  it("a page that cannot be drawn makes the file unreadable and frees what was drawn", async () => {
    let page = 0;
    const pdf = pdfOf([PAGE, PAGE], async () => {
      page += 1;
      if (page === 2) throw new Error("bad page");
    });
    const reading = readArtwork(BYTES, BOX, { signal: stay() });
    await expect(reading).rejects.toBeInstanceOf(ArtworkError);
    await expect(reading).rejects.toMatchObject({ reason: "unreadable" });
    expect(pdf.canvases().map((canvas) => canvas.width)).toEqual([0, 0]);
  });

  it("stops the page being drawn when the view goes away, and is not taken for a bad file", async () => {
    const control = new AbortController();
    let refuse: (error: Error) => void = () => undefined;
    const pdf = pdfOf([PAGE, PAGE], () => new Promise<void>((_, reject) => (refuse = reject)));
    pdf.cancel.mockImplementation(() => refuse(new Error("cancelled")));
    const reading = readArtwork(BYTES, BOX, { signal: control.signal });
    await vi.waitFor(() => expect(pdf.renders).toHaveBeenCalledOnce());
    control.abort();
    await expect(reading).rejects.toMatchObject({ name: "AbortError" });
    expect(pdf.cancel).toHaveBeenCalledOnce();
    expect(pdf.destroy).toHaveBeenCalledOnce();
    expect(pdf.canvases()[0]?.width).toBe(0);
  });
});
