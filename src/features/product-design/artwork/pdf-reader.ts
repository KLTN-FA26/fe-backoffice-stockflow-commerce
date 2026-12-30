/**
 * Reads a customer's design file (the `PRINT_READY` PDF of a submission) in the browser. pdf.js arrives by a dynamic
 * `import()` and its worker by its own URL, so neither is in a page's first load: only opening a 2D/3D view fetches them.
 * The caller gives the bytes, never a URL: the file store exposes only `ETag` to scripts, which pdf.js's range requests
 * cannot work with.
 */
import type { PDFDocumentLoadingTask } from "pdfjs-dist";

/** Starts reading `bytes`; the caller ends it with `destroy()`, whether it finished or not. */
export async function openPdf(bytes: Uint8Array): Promise<PDFDocumentLoadingTask> {
  // The legacy build carries the polyfills of recent JavaScript that older office browsers lack.
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  // pdf.js hands the buffer over to its worker, which empties it here: give it a copy.
  return pdfjs.getDocument({ data: bytes.slice() });
}
