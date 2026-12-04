"use client";

import { Box, Grid2x2 } from "lucide-react";
import { cn } from "cn";

import { UI_LABELS } from "@/constants";

import type { LucideIcon } from "lucide-react";
import type { KeyboardEvent } from "react";
import type { MapView } from "../map/useMapUrlState";

const M = UI_LABELS.warehouseMap.map;
const VIEWS: readonly { value: MapView; label: string; icon: LucideIcon }[] = [
  { value: "2d", label: M.view2d, icon: Grid2x2 },
  { value: "3d", label: M.view3d, icon: Box },
];

/**
 * Chọn 2D / 3D dạng viên tròn: viên nền `brand` trượt sau lựa chọn đang bật. Nhóm nút chọn (`role="radiogroup"`):
 * một điểm dừng Tab, ←/→ đổi lựa chọn. Dùng chung cho chế độ xem (state trên URL) và chế độ sửa (state cục bộ).
 */
export function ViewToggle({
  view,
  onChange,
}: {
  view: MapView;
  onChange: (view: MapView) => void;
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const next: MapView = view === "2d" ? "3d" : "2d";
    onChange(next);
    event.currentTarget.parentElement?.querySelector<HTMLElement>(`[data-view="${next}"]`)?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={M.viewToggle}
      className="border-border-default bg-bg-surface relative grid h-(--action-h) grid-cols-2 rounded-full border p-0.5 shadow-(--control-shadow)"
    >
      <span
        aria-hidden="true"
        className={cn(
          "bg-brand absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-full transition-transform duration-150 motion-reduce:transition-none",
          view === "3d" && "translate-x-full",
        )}
      />
      {VIEWS.map(({ value, label, icon: Icon }) => {
        const checked = view === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={checked}
            data-view={value}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(value)}
            onKeyDown={onKeyDown}
            className={cn(
              "focus-visible:ring-brand/30 relative inline-flex items-center justify-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-medium transition-colors duration-150 outline-none focus-visible:ring-2",
              checked ? "text-ink-inverse" : "text-ink-secondary hover:text-ink-primary",
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" /> {label}
          </button>
        );
      })}
    </div>
  );
}
