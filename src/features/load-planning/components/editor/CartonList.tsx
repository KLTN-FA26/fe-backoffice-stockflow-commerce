"use client";

import { useState } from "react";
import { cn } from "cn";

import { UI_LABELS } from "@/constants";
import { MoreToggle } from "@/components/shared/MoreToggle";

import type { EditVehicle } from "../../editor/types";

const C = UI_LABELS.loadPlan.editor.cartons;

/**
 * Danh sách kiện của xe đang xem để chọn từng kiện KHÔNG cần bấm trong khung 3D (kiện bị che trong chồng, người dùng bàn
 * phím). Nội dung phụ nên thu gọn, đóng mặc định. Bấm = chọn / bỏ chọn; giữ Shift hoặc Ctrl để chọn thêm.
 */
export function CartonList({
  vehicle,
  selected,
  flaggedRefs,
  onPick,
}: {
  vehicle: EditVehicle;
  selected: readonly string[];
  flaggedRefs: ReadonlySet<string>;
  onPick: (ref: string, additive: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-label={C.title} className="border-border-default space-y-2 rounded border p-3">
      <MoreToggle label={C.toggle} openLabel={C.toggle} open={open} onOpenChange={setOpen} />
      {open &&
        (vehicle.boxes.length === 0 ? (
          <p className="text-ink-tertiary text-[0.8125rem]">{C.empty}</p>
        ) : (
          <ul className="max-h-48 space-y-0.5 overflow-y-auto">
            {vehicle.boxes.map((box) => {
              const on = selected.includes(box.ref);
              return (
                <li key={box.ref}>
                  <button
                    type="button"
                    aria-pressed={on}
                    aria-label={C.pick(box.partName, box.label)}
                    onClick={(event) =>
                      onPick(box.ref, event.shiftKey || event.ctrlKey || event.metaKey)
                    }
                    className={cn(
                      "hover:bg-bg-subtle flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-xs",
                      on && "bg-bg-subtle font-semibold",
                    )}
                  >
                    <span className="min-w-0 truncate">
                      {box.partName} · {box.label}
                    </span>
                    {flaggedRefs.has(box.ref) && (
                      <span className="text-danger shrink-0">{C.flagged}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        ))}
    </section>
  );
}
