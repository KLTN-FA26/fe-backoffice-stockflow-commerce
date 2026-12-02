"use client";

import { useEffect, useState } from "react";

import type { RefObject } from "react";

/** Whether the element is narrower than `px`, followed as it resizes; wide until measured (and where nothing measures). */
export function useNarrowerThan(ref: RefObject<HTMLElement | null>, px: number) {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setNarrow(entry.contentRect.width < px);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, px]);
  return narrow;
}
