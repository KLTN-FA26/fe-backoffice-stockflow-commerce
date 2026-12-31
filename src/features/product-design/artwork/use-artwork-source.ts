"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { QUERY_ROOTS } from "@/lib/api/query-roots";

import { getDesignFile, getDesignTemplate } from "./api";
import { useArtworkPictures } from "./use-artwork-pictures";

import type { MeasuredModel } from "../model3d/model-types";
import type { SurfaceSource } from "../model3d/surface-types";
import type { Artwork } from "./read-artwork";

/** Kept briefly after the last view closes: opening it larger, or the previous design again, reads nothing twice. */
const KEEP_MS = 60_000;

const artworkKeys = {
  /** Under the design's own key (`designKeys.design` of `features/design-review`), so a decision drops it too. */
  template: (designId: string) => [...QUERY_ROOTS.designs, "design", designId, "template"] as const,
  /** Apart from it: a stored file never changes, and up to 50 MB is not to be read again with every refresh. */
  file: (designId: string, artifactId: string) =>
    ["design-artwork-file", designId, artifactId] as const,
};

/** The file of a submission to draw (`PRINT_READY`). */
export interface DesignFileRef {
  artifactId: string;
  /** The design changed after this file was made: it is not a picture of what is being decided. */
  outdated: boolean;
}

export type ArtworkUnavailable =
  "noFile" | "outdated" | "notFrozen" | "unsupported" | "mismatch" | "unreadable" | "loadFailed";

export type ArtworkState =
  | { status: "loading" }
  | { status: "unavailable"; reason: ArtworkUnavailable; retry?: () => void }
  | { status: "ready"; artwork: Artwork; model: MeasuredModel; modelUrl: string | null };

export interface ArtworkRequest {
  designId: string;
  /** `undefined` while the design's files load; `null` when it has none to draw. */
  file: DesignFileRef | null | undefined;
  /** Set when the design's files could not be read: asks for them again. */
  retryFile?: () => void;
  /** The form of a tapered cup's artwork the design names (`print.artworkForm`), when it does. */
  artworkForm: string | null | undefined;
  /** Still being decided: drawn on the template as it is now. A decided design needs the one kept with it. */
  underReview: boolean;
}

/** Everything a view of the design is drawn from, or why it cannot be drawn (kltn-docs 12 §4.4 step 13). */
export function useArtworkSource(request: ArtworkRequest): ArtworkState {
  const { designId, file, retryFile, artworkForm, underReview } = request;
  const wanted = file && !file.outdated ? file : null;
  const template = useQuery({
    queryKey: artworkKeys.template(designId),
    queryFn: ({ signal }) => getDesignTemplate(designId, signal),
    enabled: wanted !== null,
    // Its link is signed anew each time and is good for a working session: asking again would only change the link.
    staleTime: Infinity,
    gcTime: KEEP_MS,
  });
  const { model, printAreas, frozen } = template.data ?? {};
  const drawable = Boolean(model && printAreas?.length) && (underReview || frozen === true);
  const bytes = useQuery({
    queryKey: artworkKeys.file(designId, wanted?.artifactId ?? ""),
    queryFn: ({ signal }) => getDesignFile(designId, wanted?.artifactId ?? "", signal),
    enabled: wanted !== null && drawable,
    staleTime: Infinity,
    gcTime: KEEP_MS,
  });
  const source = useMemo<SurfaceSource | null>(
    () => (model && printAreas?.length ? { model, printAreas } : null),
    [model, printAreas],
  );
  const pictures = useArtworkPictures(bytes.data, drawable ? source : null, artworkForm);

  if (file === undefined && retryFile)
    return { status: "unavailable", reason: "loadFailed", retry: retryFile };
  if (file === undefined) return { status: "loading" };
  if (file === null) return { status: "unavailable", reason: "noFile" };
  if (file.outdated) return { status: "unavailable", reason: "outdated" };
  const failed = [template, bytes].find((query) => query.isError);
  if (failed)
    return {
      status: "unavailable",
      reason: "loadFailed",
      retry: () => void failed.refetch(),
    };
  if (!template.data) return { status: "loading" };
  if (!model || !source) return { status: "unavailable", reason: "unsupported" };
  if (!drawable) return { status: "unavailable", reason: "notFrozen" };
  if (pictures.status === "failed") return { status: "unavailable", reason: pictures.reason };
  if (pictures.status === "loading") return { status: "loading" };
  return {
    status: "ready",
    artwork: pictures.artwork,
    model,
    modelUrl: template.data.model3d?.url ?? null,
  };
}
