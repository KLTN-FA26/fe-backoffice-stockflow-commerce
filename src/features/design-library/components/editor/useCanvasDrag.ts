"use client";

import { useState } from "react";

import { snapMove } from "@/features/design-library/text/snap";
import { partBox } from "@/features/design-library/text/text-doc";
import { movePart, scalePart } from "@/features/design-library/text/text-ops";

import type { PointerEvent as ReactPointerEvent } from "react";
import type { Box, TextDoc, TextKit } from "@/features/design-library/text/text-doc";

/** Bắt vào đường gióng khi còn cách chừng này px. */
const SNAP_PX = 6;
/** Nhích dưới mức này là bấm chọn, không phải kéo. */
const CLICK_PX = 3;

interface Point {
  x: number;
  y: number;
}
interface Drag {
  kind: "move" | "scale";
  id: string;
  from: Point;
  /** Khung nhìn lúc bắt đầu kéo: giữ yên tới khi thả, nếu không chữ chạy khỏi con trỏ. */
  view: Box;
  result: TextDoc;
  guides: { x: number | null; y: number | null };
}

const NO_GUIDES = { x: null, y: null };

interface DragOptions {
  doc: TextDoc;
  kit: TextKit;
  view: Box;
  onChange: (doc: TextDoc) => void;
}

/** Kéo để dời và kéo góc để đổi cỡ. Đang kéo thì vẽ bản tạm; thả mới ghi một bước. */
export function useCanvasDrag({ doc, kit, view, onChange }: DragOptions) {
  const [drag, setDrag] = useState<Drag | null>(null);

  /** px cho 1 mm: `viewBox` vừa khít khung (xMidYMid meet). */
  const scaleOf = (rect: DOMRect, of: Box) =>
    Math.min(rect.width / of.width, rect.height / of.height) || 1;

  const start = (kind: Drag["kind"], id: string, event: ReactPointerEvent<SVGElement>) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.ownerSVGElement?.setPointerCapture?.(event.pointerId);
    const from = { x: event.clientX, y: event.clientY };
    setDrag({ kind, id, from, view, result: doc, guides: NO_GUIDES });
  };

  const moved = (at: Point, rect: DOMRect, of: Drag): Drag => {
    const scale = scaleOf(rect, of.view);
    const part = doc.parts.find((each) => each.id === of.id);
    if (!part) return of;
    const box = partBox(part, kit);
    if (of.kind === "scale") {
      const centre = {
        x:
          rect.left +
          rect.width / 2 +
          (box.x + box.width / 2 - of.view.x - of.view.width / 2) * scale,
        y:
          rect.top +
          rect.height / 2 +
          (box.y + box.height / 2 - of.view.y - of.view.height / 2) * scale,
      };
      const far = (point: Point) => Math.hypot(point.x - centre.x, point.y - centre.y);
      const factor = far(at) / Math.max(1, far(of.from));
      return { ...of, result: scalePart(doc, of.id, factor, kit) };
    }
    const others = doc.parts.filter((each) => each !== part).map((each) => partBox(each, kit));
    const by = { dx: (at.x - of.from.x) / scale, dy: (at.y - of.from.y) / scale };
    const snapped = snapMove(box, others, by, SNAP_PX / scale);
    return {
      ...of,
      result: movePart(doc, of.id, snapped.dx, snapped.dy),
      guides: { x: snapped.x, y: snapped.y },
    };
  };

  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!drag) return;
    const at = { x: event.clientX, y: event.clientY };
    const still = Math.hypot(at.x - drag.from.x, at.y - drag.from.y) < CLICK_PX;
    if (still && drag.result === doc) return;
    setDrag(moved(at, event.currentTarget.getBoundingClientRect(), drag));
  };
  const onPointerUp = () => {
    if (!drag) return;
    if (drag.result !== doc) onChange(drag.result);
    setDrag(null);
  };

  return {
    start,
    doc: drag?.result ?? doc,
    view: drag?.view ?? view,
    guides: drag?.guides ?? NO_GUIDES,
    handlers: { onPointerMove, onPointerUp, onPointerCancel: () => setDrag(null) },
  };
}
