"use client";

import { useEffect, useRef, useState } from "react";

import { fitPxPerMm, orderAreas, stepZoom, type SheetLayout, type ViewBox } from "./sheet-layout";

import type { PrintAreaCode } from "../../model3d/model-types";

type Sheet = { code: PrintAreaCode; width: number; height: number };

/**
 * The flat sheets' view (CF-03): the layout (2×2 grid by default) and the zoom over the layout's own scale (1): the
 * grid fits the box both ways; a row fills the box's height and scrolls sideways. The box is measured on the frame round
 * the scroll box, whose size never follows its content: zooming scrolls inside it, nothing on the page moves, and a
 * scroll bar showing up does not change the scale. In a row the mouse wheel scrolls sideways without Shift, while there
 * is room to go that way; at an end the page scrolls as usual.
 */
export function useSheetView(sheets: readonly Sheet[]) {
  const frameRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [layout, setLayoutState] = useState<SheetLayout>("grid");
  const [zoom, setZoom] = useState(1);
  const [box, setBox] = useState<ViewBox>({ width: 0, height: 0 });

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      // A hair less than the frame: a sheet fitted to the pixel never rounds into a scroll bar.
      const width = Math.max(frame.clientWidth - 2, 0);
      const height = Math.max(frame.clientHeight - 2, 0);
      setBox((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || layout !== "row") return;
    const onWheel = (event: WheelEvent) => {
      if (event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      const room = scroller.scrollWidth - scroller.clientWidth;
      const goes = event.deltaY > 0 ? scroller.scrollLeft < room - 1 : scroller.scrollLeft > 0;
      if (room <= 0 || !goes) return;
      event.preventDefault();
      scroller.scrollLeft += event.deltaY;
    };
    scroller.addEventListener("wheel", onWheel, { passive: false });
    return () => scroller.removeEventListener("wheel", onWheel);
  }, [layout]);

  const sizes = orderAreas(sheets, layout);
  /** The whole layout in the box ("Vừa khung"). */
  const whole = fitPxPerMm(box, sizes, layout, "both");
  /** 100 %: the grid in the box; a row as tall as the box, scrolled sideways. */
  const base =
    layout === "row" && sheets.length > 1 ? fitPxPerMm(box, sizes, layout, "height") : whole;
  return {
    frameRef,
    scrollRef,
    layout,
    /** Another layout starts at its own 100 %. */
    setLayout: (next: SheetLayout) => {
      setLayoutState(next);
      setZoom(1);
    },
    zoom,
    cssPxPerMm: base * zoom,
    zoomIn: () => setZoom((z) => stepZoom(z, 1)),
    zoomOut: () => setZoom((z) => stepZoom(z, -1)),
    fit: () => setZoom(base > 0 ? whole / base : 1),
    /** The sheets are bigger than the box: it scrolls (the row's hint says so). */
    overflows: whole > 0 && base * zoom > whole + 1e-9,
  };
}
