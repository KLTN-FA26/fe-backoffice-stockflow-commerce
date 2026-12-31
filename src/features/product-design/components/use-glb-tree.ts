"use client";

import { useEffect, useEffectEvent, useState } from "react";

import type { Object3D } from "three";

/** Loads a stored `.glb` from its link (`loadGlb` of `model3d`), replaceable in tests. */
export type StoredGlbLoader = (url: string, opts: { signal: AbortSignal }) => Promise<Object3D>;

export type StoredModelPhase =
  { status: "loading" } | { status: "failed" } | { status: "done"; root: Object3D };

/**
 * A stored `.glb` loaded into a tree. three.js is not imported here: `../model3d` arrives by a dynamic `import()` once
 * the file's link is known, so the page stays light until then.
 *
 * The file is loaded once per `key`, never again because its short-lived link was refreshed: the link is read when the
 * load starts. The tree is freed when the key changes or the view unmounts.
 */
export function useGlbTree(
  key: string,
  url: string | null,
  loadModel?: StoredGlbLoader,
): StoredModelPhase {
  const [loaded, setLoaded] = useState<{ key: string; phase: StoredModelPhase } | null>(null);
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

  return loaded?.key === key ? loaded.phase : { status: "loading" };
}
