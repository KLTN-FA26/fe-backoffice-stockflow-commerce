"use client";

/**
 * The stored `.glb` of a saved configuration, loaded into a tree for the view mode's 3D view. three.js is not imported
 * here: `../model3d` arrives by a dynamic `import()` once the file's link is known, so the page stays light until then.
 *
 * The file is loaded once per stored version (template, version, retry), never again because the short-lived link was
 * refreshed: the link is read when the load starts. The tree is freed when the version changes or the view unmounts.
 */
import { useCallback, useEffect, useEffectEvent, useState } from "react";

import { useModelFileUrl } from "../queries";

import type { Object3D } from "three";
import type { PrintConfigDto } from "../types";

/** Loads a stored `.glb` from its link (`loadGlb` of `model3d`), replaceable in tests. */
export type StoredGlbLoader = (url: string, opts: { signal: AbortSignal }) => Promise<Object3D>;

export type StoredModelPhase =
  { status: "loading" } | { status: "failed" } | { status: "done"; root: Object3D };

export function useStoredModel(config: PrintConfigDto, loadModel?: StoredGlbLoader) {
  const link = useModelFileUrl(config);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; phase: StoredModelPhase } | null>(null);
  const key = `${config.templateId}:${config.version}:${attempt}`;
  const url = link.data?.url ?? null;
  const hasUrl = url !== null;
  const currentUrl = useEffectEvent(() => url);

  useEffect(() => {
    const source = hasUrl ? currentUrl() : null;
    if (source === null) return;
    const control = new AbortController();
    let held: { root: Object3D; dispose: (root: Object3D) => void } | null = null;
    void (async () => {
      try {
        const model3d = await import("../model3d");
        const root = await (loadModel ?? model3d.loadGlb)(source, { signal: control.signal });
        if (control.signal.aborted) {
          model3d.disposeGlbTree(root);
          return;
        }
        held = { root, dispose: model3d.disposeGlbTree };
        setLoaded({ key, phase: { status: "done", root } });
      } catch {
        if (!control.signal.aborted) setLoaded({ key, phase: { status: "failed" } });
      }
    })();
    return () => {
      control.abort();
      held?.dispose(held.root);
    };
  }, [key, hasUrl, loadModel]);

  const retry = useCallback(async () => {
    // A failed link is asked again first; a failed download gets a new link too (the old one may have expired).
    await link.refetch();
    setAttempt((n) => n + 1);
  }, [link]);

  const phase: StoredModelPhase = link.isError
    ? { status: "failed" }
    : loaded?.key === key
      ? loaded.phase
      : { status: "loading" };
  return { phase, retry };
}
