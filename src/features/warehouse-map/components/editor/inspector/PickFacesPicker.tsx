"use client";

import { cn } from "cn";

import { UI_LABELS } from "@/constants";

import type { DraftShelf } from "@/features/warehouse-map/draft";

type Faces = DraftShelf["pickFaces"];
type Face = keyof Faces;

const F = UI_LABELS.warehouseMap.faces;

// Vị trí nút quanh kệ trong lưới 3×3 + cạnh kệ tô xanh khi mặt đó bật
const SLOT: Record<Face, string> = {
  north: "col-start-2 row-start-1",
  west: "col-start-1 row-start-2",
  east: "col-start-3 row-start-2",
  south: "col-start-2 row-start-3",
};
const EDGE: Record<Face, string> = {
  north: "border-t-dot-info",
  west: "border-l-dot-info",
  east: "border-r-dot-info",
  south: "border-b-dot-info",
};
const FACES: readonly Face[] = ["north", "west", "east", "south"];

/**
 * Mặt lấy hàng dạng sơ đồ: kệ ở giữa, bốn hướng bấm bật / tắt quanh kệ — nhìn là biết lấy hàng từ phía nào.
 * Hướng theo bản đồ (Bắc ở trên), không theo góc xoay của kệ.
 */
export function PickFacesPicker({
  faces,
  disabled,
  onChange,
}: {
  faces: Faces;
  disabled?: boolean;
  onChange: (faces: Faces) => void;
}) {
  return (
    <div className="grid w-fit grid-cols-[auto_6rem_auto] grid-rows-[auto_2.5rem_auto] items-center justify-items-center gap-1.5">
      <div
        aria-hidden
        className={cn(
          "bg-bg-muted border-border-strong col-start-2 row-start-2 size-full rounded-[var(--r-sm)] border-[3px]",
          FACES.filter((face) => faces[face]).map((face) => EDGE[face]),
        )}
      />
      {FACES.map((face) => (
        <button
          key={face}
          type="button"
          disabled={disabled}
          aria-pressed={faces[face]}
          onClick={() => onChange({ ...faces, [face]: !faces[face] })}
          className={cn(
            SLOT[face],
            "border-border-default text-ink-secondary hover:bg-bg-muted hover:text-ink-primary focus-visible:ring-border-strong h-7 min-w-12 rounded-full border px-2.5 text-xs outline-none focus-visible:ring-2 disabled:opacity-50",
            "aria-pressed:border-dot-info aria-pressed:bg-dot-info/10 aria-pressed:text-accent-text aria-pressed:font-semibold",
          )}
        >
          {F[face]}
        </button>
      ))}
    </div>
  );
}
