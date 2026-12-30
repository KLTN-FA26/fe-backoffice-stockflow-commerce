"use client";

import { useCallback, useState } from "react";

import { useModelFileUrl } from "../queries";
import { useGlbTree } from "./use-glb-tree";

import type { PrintConfigDto } from "../types";
import type { StoredGlbLoader, StoredModelPhase } from "./use-glb-tree";

/**
 * The stored `.glb` of a saved configuration, loaded into a tree for the view mode's 3D view: once per stored version
 * (template, version, retry).
 */
export function useStoredModel(config: PrintConfigDto, loadModel?: StoredGlbLoader) {
  const link = useModelFileUrl(config);
  const [attempt, setAttempt] = useState(0);
  const loaded = useGlbTree(
    `${config.templateId}:${config.version}:${attempt}`,
    link.data?.url ?? null,
    loadModel,
  );

  const retry = useCallback(async () => {
    // A failed link is asked again first; a failed download gets a new link too (the old one may have expired).
    await link.refetch();
    setAttempt((n) => n + 1);
  }, [link]);

  const phase: StoredModelPhase = link.isError ? { status: "failed" } : loaded;
  return { phase, retry };
}
