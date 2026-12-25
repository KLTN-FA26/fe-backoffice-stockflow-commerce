"use client";

import { useEffect, useState } from "react";

/**
 * Whether an element takes room on screen: false while a container query hides it (`hidden @3xl/pane:flex`). The ⋯ menu
 * needs it because its popover renders outside the pane, where that container query does not reach.
 */
export function useShown<T extends HTMLElement>() {
  const [element, setElement] = useState<T | null>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setShown(element.offsetWidth > 0));
    observer.observe(element);
    return () => {
      observer.disconnect();
      setShown(false);
    };
  }, [element]);
  return [setElement, shown] as const;
}
