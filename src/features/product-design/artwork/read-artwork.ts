/**
 * The customer's design file as one transparent picture per print area, sized to the area's surface, so the 3D model and
 * the flat sheet show the same pixels (kltn-docs 12 §4.4 step 13). Each page is drawn once.
 */
import { DESIGN_ARTWORK as ART } from "@/constants/numbers";

import { tracePath } from "../model3d/grid-texture";
import { surfacesOfPages } from "./page-fit";
import { placePage, ptToMm } from "./page-placement";
import { openPdf } from "./pdf-reader";

import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import type { OptionalContentConfig } from "pdfjs-dist/types/src/display/optional_content_config";
import type { PrintAreaCode } from "../model3d/model-types";
import type { PrintSurface, SurfaceSource } from "../model3d/surface-types";
import type { PageBoxMm } from "./page-fit";

export type ArtworkPictures = ReadonlyMap<PrintAreaCode, HTMLCanvasElement>;

export interface Artwork {
  /** The template with the form the file was drawn in. */
  source: SurfaceSource;
  pictures: ArtworkPictures;
}

/** Why there is no picture: the file is of another template, or it cannot be read. */
export type ArtworkFailure = "mismatch" | "unreadable";

export class ArtworkError extends Error {
  constructor(readonly reason: ArtworkFailure) {
    super(`The design file cannot be shown: ${reason}`);
    this.name = "ArtworkError";
  }
}

const boxOf = (page: PDFPageProxy): PageBoxMm => {
  const [left = 0, bottom = 0, right = 0, top = 0] = page.view.map(ptToMm);
  return [left, bottom, right, top];
};

/** The layer of guide lines the storefront draws for the workshop is not artwork: the view draws its own lines. */
async function withoutGuides(pdf: PDFDocumentProxy): Promise<OptionalContentConfig> {
  const layers: OptionalContentConfig = await pdf.getOptionalContentConfig();
  for (const [id, group] of layers) {
    if (group.name === ART.guidesLayerName) layers.setVisibility(id, false);
  }
  return layers;
}

/** Erases what lies outside the print area: a fan's background is a rectangle on the page, larger than the fan. */
function keepInside(ctx: CanvasRenderingContext2D, surface: PrintSurface, pxPerMm: number) {
  ctx.save();
  ctx.setTransform(pxPerMm, 0, 0, pxPerMm, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  tracePath(ctx, surface.outline());
  ctx.fill();
  ctx.restore();
}

async function drawPage(
  page: PDFPageProxy,
  surface: PrintSurface,
  layers: OptionalContentConfig,
  signal: AbortSignal,
): Promise<HTMLCanvasElement> {
  const place = placePage(surface, boxOf(page));
  const canvas = document.createElement("canvas");
  canvas.width = place.width;
  canvas.height = place.height;
  const canvasContext = canvas.getContext("2d");
  if (!canvasContext) throw new Error("No 2D context for the picture");
  const task = page.render({
    // Our own context: given the canvas, pdf.js makes one without transparency, and the bare stock comes out black.
    canvas: null,
    canvasContext,
    viewport: page.getViewport({ scale: place.scale }),
    transform: [1, 0, 0, 1, place.left, place.top],
    background: "rgba(0,0,0,0)",
    optionalContentConfigPromise: Promise.resolve(layers),
  });
  const stop = () => task.cancel();
  signal.addEventListener("abort", stop, { once: true });
  try {
    await task.promise;
  } catch (error) {
    freePicture(canvas);
    throw error;
  } finally {
    signal.removeEventListener("abort", stop);
  }
  keepInside(canvasContext, surface, place.pxPerMm);
  return canvas;
}

function freePicture(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

/** Gives back the pixels of every picture: a phone or an office machine does not wait for the garbage collector. */
export function freeArtwork({ pictures }: Artwork): void {
  pictures.forEach(freePicture);
}

async function draw(
  pdf: PDFDocumentProxy,
  source: SurfaceSource,
  hint: string | null | undefined,
  signal: AbortSignal,
): Promise<Artwork> {
  const pages = await Promise.all(
    Array.from({ length: pdf.numPages }, (_, at) => pdf.getPage(at + 1)),
  );
  const read = surfacesOfPages(source, pages.map(boxOf), hint);
  if (!read) throw new ArtworkError("mismatch");
  const layers = await withoutGuides(pdf);
  const pictures = new Map<PrintAreaCode, HTMLCanvasElement>();
  try {
    for (const [at, code] of read.surfaces.order.entries()) {
      const [page, surface] = [pages[at], read.surfaces.byCode[code]];
      if (!page || !surface) continue;
      signal.throwIfAborted();
      pictures.set(code, await drawPage(page, surface, layers, signal));
    }
  } catch (error) {
    pictures.forEach(freePicture);
    throw error;
  }
  return { source: read.source, pictures };
}

/**
 * Draws the design file `bytes` on the surfaces of `source`. `hint` is the form of a tapered cup the design names
 * (`print.artworkForm`), when it does. Throws `ArtworkError`, or the abort reason of `signal`. The caller frees the
 * pictures with `freeArtwork`.
 */
export async function readArtwork(
  bytes: Uint8Array,
  source: SurfaceSource,
  { hint, signal }: { hint?: string | null; signal: AbortSignal },
): Promise<Artwork> {
  const task = await openPdf(bytes);
  try {
    signal.throwIfAborted();
    const pdf = await task.promise;
    return await draw(pdf, source, hint, signal);
  } catch (error) {
    signal.throwIfAborted();
    throw error instanceof ArtworkError ? error : new ArtworkError("unreadable");
  } finally {
    await task.destroy();
  }
}
