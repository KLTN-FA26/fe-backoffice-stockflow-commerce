"use client";

import { useLayoutEffect, useRef, useState } from "react";

/** The suffix stands `right-2.5` (10px) from the field's edge; the value keeps 6px clear of it. */
const SUFFIX_INSET_PX = 10;
const SUFFIX_GAP_PX = 6;

/**
 * Right padding that keeps a field's value clear of the unit drawn over its right end. A fixed `pr-7` fitted "₫" but
 * not "₫/cái", whose last digit ran under the unit; the padding is read from the unit's own width instead, and read
 * again when it changes (web font loaded, another unit).
 */
export function useSuffixPadding<T extends HTMLElement>(suffix: string | undefined) {
  const suffixRef = useRef<T | null>(null);
  const [paddingRight, setPaddingRight] = useState<number | undefined>(undefined);

  useLayoutEffect(() => {
    const el = suffixRef.current;
    if (!suffix || !el) {
      setPaddingRight(undefined);
      return;
    }
    const measure = () => {
      const width = el.getBoundingClientRect().width;
      setPaddingRight(width > 0 ? Math.ceil(width) + SUFFIX_INSET_PX + SUFFIX_GAP_PX : undefined);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [suffix]);

  return { suffixRef, paddingStyle: paddingRight === undefined ? undefined : { paddingRight } };
}
