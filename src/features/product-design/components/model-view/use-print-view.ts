"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { openLid } from "./open-lid";
import { buildPrintView, undoPrintView } from "./print-view";

import type { BuildPrintViewArgs, PrintView } from "./print-view";

/** Where the built view is kept for React to read: the view is a resource made and freed by an effect, not state. */
function createHolder() {
  let current: PrintView | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set(next: PrintView | null) {
      current = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

/**
 * The meshes laid on the loaded model (the numbered grid, or `layer`; keep it stable) while `enabled`: built when it starts, and taken away (the file's own meshes
 * shown again, everything made freed) when the inputs change, `enabled` ends or the component unmounts. `stamp` is
 * the theme: a new one paints the grid again in the new colours. `lidOpen` turns up the lid of a box that has one, with
 * the grid or without it; it is closed again before anything else is built, because a grid is worked out from where the
 * print parts lie on the closed box.
 */
export function usePrintView({
  root,
  parts,
  template,
  model,
  layer,
  enabled,
  lidOpen,
  stamp,
}: BuildPrintViewArgs & {
  enabled: boolean;
  lidOpen: boolean;
  stamp: string;
}): PrintView | null {
  const [holder] = useState(createHolder);
  useEffect(() => {
    const built = enabled ? buildPrintView({ root, parts, template, model, layer }) : null;
    const closeLid = lidOpen ? openLid(root, built) : null;
    holder.set(built);
    return () => {
      closeLid?.();
      if (built) undoPrintView(built);
      holder.set(null);
    };
  }, [holder, root, parts, template, model, layer, enabled, lidOpen, stamp]);
  return useSyncExternalStore(holder.subscribe, holder.get, () => null);
}
