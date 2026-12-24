"use client";

import { TEXT_TEMPLATE_LABELS as T, TEXT_TEMPLATE_LIMITS as LIMITS } from "@/constants";

import { partBox } from "@/features/design-library/text/text-doc";

import { TextGlyphs, UNITS_PER_MM as U } from "../TextGlyphs";

import type { KeyboardEvent, PointerEvent } from "react";
import type { DocPart, TextKit } from "@/features/design-library/text/text-doc";

const NUDGE: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

interface CanvasPartProps {
  part: DocPart;
  kit: TextKit;
  selected: boolean;
  onSelect: () => void;
  onGrab: (event: PointerEvent<SVGElement>) => void;
  onNudge: (dx: number, dy: number) => void;
  onRemove: () => void;
}

/** Một phần chữ trên khung soạn: bấm chọn, kéo dời, phím mũi tên nhích, Delete xoá. */
export function CanvasPart({
  part,
  kit,
  selected,
  onSelect,
  onGrab,
  onNudge,
  onRemove,
}: CanvasPartProps) {
  const box = partBox(part, kit);
  const onKeyDown = (event: KeyboardEvent) => {
    const way = NUDGE[event.key];
    if (way) {
      const far = event.shiftKey ? LIMITS.nudgeFarMm : LIMITS.nudgeMm;
      onNudge(way[0] * far, way[1] * far);
    } else if (event.key === "Delete" || event.key === "Backspace") onRemove();
    else return;
    event.preventDefault();
  };
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={T.part(part.content)}
      aria-pressed={selected}
      className="group cursor-move outline-none"
      onFocus={onSelect}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        event.currentTarget.focus({ preventScroll: true });
        onSelect();
        onGrab(event);
      }}
    >
      <TextGlyphs part={part} kit={kit} />
      <rect
        x={box.x * U}
        y={box.y * U}
        width={box.width * U}
        height={box.height * U}
        fill="transparent"
        vectorEffect="non-scaling-stroke"
        strokeWidth={1.5}
        className={
          selected
            ? "stroke-dot-info group-focus-visible:stroke-[2.5]"
            : "hover:stroke-border-strong stroke-transparent"
        }
      />
    </g>
  );
}
