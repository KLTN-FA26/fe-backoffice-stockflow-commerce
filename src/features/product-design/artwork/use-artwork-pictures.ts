"use client";

import { useEffect, useState } from "react";

import type { SurfaceSource } from "../model3d/surface-types";
import type { Artwork, ArtworkFailure } from "./read-artwork";

type Pictures =
  | { status: "loading" }
  | { status: "failed"; reason: ArtworkFailure }
  | { status: "done"; artwork: Artwork };

/**
 * The design file drawn on its surfaces, once `bytes` and `source` are known. Drawn again only for another file or
 * template; a drawing under way is stopped when they change or the view unmounts, and its pictures are freed. The code
 * that draws (and pdf.js behind it) is fetched here, on demand.
 */
export function useArtworkPictures(
  bytes: Uint8Array | undefined,
  source: SurfaceSource | null,
  hint: string | null | undefined,
): Pictures {
  const [drawn, setDrawn] = useState<{ of: readonly unknown[]; is: Pictures }>();

  useEffect(() => {
    if (!bytes || !source) return;
    const of = [bytes, source, hint];
    const control = new AbortController();
    let release: (() => void) | null = null;
    void (async () => {
      const { ArtworkError, freeArtwork, readArtwork } = await import("./read-artwork");
      try {
        const artwork = await readArtwork(bytes, source, { hint, signal: control.signal });
        if (control.signal.aborted) return freeArtwork(artwork);
        release = () => freeArtwork(artwork);
        setDrawn({ of, is: { status: "done", artwork } });
      } catch (error) {
        if (control.signal.aborted) return;
        const reason = error instanceof ArtworkError ? error.reason : "unreadable";
        // The cause is for the console; the person is told what to do instead.
        console.warn("The design file could not be drawn:", error);
        setDrawn({ of, is: { status: "failed", reason } });
      }
    })();
    return () => {
      control.abort();
      release?.();
    };
  }, [bytes, source, hint]);

  // A drawing of anything else has been freed by now.
  const current = drawn && [bytes, source, hint].every((part, at) => part === drawn.of[at]);
  return current ? drawn.is : { status: "loading" };
}
