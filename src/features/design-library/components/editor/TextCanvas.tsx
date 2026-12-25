"use client";

import { TEXT_TEMPLATE_LABELS as T } from "@/constants";

import { partBox, unionBox } from "@/features/design-library/text/text-doc";
import { movePart } from "@/features/design-library/text/text-ops";

import { UNITS_PER_MM as U } from "../TextGlyphs";
import { CanvasPart } from "./CanvasPart";
import { useCanvasDrag } from "./useCanvasDrag";

import type { Box, TextDoc, TextKit } from "@/features/design-library/text/text-doc";
import type { TextEditorState } from "./useTextEditor";

/** Nửa khung nhìn nhỏ nhất và bậc nới rộng (mm): sửa chữ một chút thì khung không co giãn theo. */
const HALF = { width: 60, height: 35, step: 20, margin: 8 } as const;
/** Ô vuông kéo cỡ, theo bề rộng khung nhìn. */
const HANDLE = 0.014;

/** Khung nhìn quanh gốc của mẫu, đủ chứa mọi phần. */
function viewOf(doc: TextDoc, kit: TextKit): Box {
  const box = unionBox(doc.parts.map((part) => partBox(part, kit)));
  const half = (from: number, size: number, least: number) => {
    const need = Math.max(Math.abs(from), Math.abs(from + size)) + HALF.margin;
    return need <= least ? least : Math.ceil(need / HALF.step) * HALF.step;
  };
  const width = box ? half(box.x, box.width, HALF.width) : HALF.width;
  const height = box ? half(box.y, box.height, HALF.height) : HALF.height;
  return { x: -width, y: -height, width: 2 * width, height: 2 * height };
}

/** Khung soạn: vẽ mẫu bằng SVG như hình nhỏ của studio, chọn / kéo / đổi cỡ ngay trên hình. */
export function TextCanvas({ editor }: { editor: TextEditorState }) {
  const { doc: saved, kit, selected } = editor;
  const drag = useCanvasDrag({
    doc: saved,
    kit,
    view: viewOf(saved, kit),
    onChange: (next) => editor.change(next),
  });
  const { view, guides } = drag;
  const active = drag.doc.parts.find((part) => part.id === selected?.id);
  const box = active && partBox(active, kit);
  const handle = view.width * HANDLE;
  const corners = box
    ? ([
        [box.x, box.y, "cursor-nwse-resize"],
        [box.x + box.width, box.y, "cursor-nesw-resize"],
        [box.x, box.y + box.height, "cursor-nesw-resize"],
        [box.x + box.width, box.y + box.height, "cursor-nwse-resize"],
      ] as const)
    : [];
  return (
    <svg
      role="group"
      aria-label={T.canvas}
      viewBox={[view.x, view.y, view.width, view.height].map((mm) => mm * U).join(" ")}
      className="block h-full w-full touch-none select-none"
      onPointerDown={() => editor.select(null)}
      {...drag.handlers}
    >
      {drag.doc.parts.map((part) => (
        <CanvasPart
          key={part.id}
          part={part}
          kit={kit}
          selected={part.id === active?.id}
          onSelect={() => editor.select(part.id)}
          onGrab={(event) => drag.start("move", part.id, event)}
          onNudge={(dx, dy) => editor.change(movePart(saved, part.id, dx, dy), `nudge:${part.id}`)}
          onRemove={() => editor.remove(part.id)}
        />
      ))}
      <g className="stroke-dot-special pointer-events-none" strokeWidth={1}>
        {guides.x !== null && (
          <line
            x1={guides.x * U}
            x2={guides.x * U}
            y1={view.y * U}
            y2={(view.y + view.height) * U}
            vectorEffect="non-scaling-stroke"
          />
        )}
        {guides.y !== null && (
          <line
            x1={view.x * U}
            x2={(view.x + view.width) * U}
            y1={guides.y * U}
            y2={guides.y * U}
            vectorEffect="non-scaling-stroke"
          />
        )}
      </g>
      {active &&
        corners.map(([x, y, cursor], i) => (
          <rect
            key={i}
            x={(x - handle / 2) * U}
            y={(y - handle / 2) * U}
            width={handle * U}
            height={handle * U}
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
            className={`fill-bg-surface stroke-dot-info ${cursor}`}
            onPointerDown={(event) => drag.start("scale", active.id, event)}
          >
            <title>{T.resize}</title>
          </rect>
        ))}
    </svg>
  );
}
