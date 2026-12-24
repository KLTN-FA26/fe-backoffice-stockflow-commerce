"use client";

import { boxOf } from "@/features/warehouse-map/selectors";

import { fitLabel } from "./shape-utils";

import type { LayoutShelf } from "@/features/warehouse-map/types";

/** Mã kệ giữa hình kệ: chữ tự co theo cỡ kệ, kệ đứng thì xoay dọc; kệ quá nhỏ thì không vẽ. */
export function ShelfCode({ shelf }: { shelf: Pick<LayoutShelf, "code" | "footprint"> }) {
  const box = boxOf(shelf.footprint);
  const label = fitLabel(shelf.code, box.w, box.h);
  if (!label) return null;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  return (
    <text
      x={cx}
      y={cy}
      fontSize={label.size}
      textAnchor="middle"
      dominantBaseline="central"
      transform={label.vertical ? `rotate(-90 ${cx} ${cy})` : undefined}
      className="fill-ink-primary pointer-events-none font-[family-name:var(--font-mono)] font-semibold"
    >
      {shelf.code}
    </text>
  );
}
