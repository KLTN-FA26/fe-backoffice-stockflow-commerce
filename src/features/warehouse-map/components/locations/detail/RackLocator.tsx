"use client";

import Link from "next/link";
import { cn } from "cn";

import { WAREHOUSE_LOCATION_LABELS as L } from "@/constants";

import type { LayoutShelf } from "@/features/warehouse-map/types";

const D = L.detail;

/**
 * Vị trí trong kệ: mặt đứng thu nhỏ của kệ chứa bin, tầng cao ở trên, mỗi bin một ô. Ô đang xem tô đậm; ô khác là link
 * sang trang của bin đó — đi bin bên cạnh không phải quay lại danh sách. Bin không dùng được ô mờ.
 */
export function RackLocator({
  shelf,
  current,
  hrefOf,
}: {
  shelf: LayoutShelf;
  current: string;
  hrefOf: (code: string) => string;
}) {
  const levels = [...shelf.levels].sort((a, b) => b.levelIndex - a.levelIndex);
  return (
    <nav aria-label={D.locator}>
      <ol className="border-ink-tertiary m-0 list-none border-x-4 p-0">
        {levels.map((level) => (
          <li
            key={level.id}
            className="border-ink-secondary flex items-stretch gap-1 border-b-4 px-1.5 pt-1.5 pb-1"
          >
            <span className="text-ink-tertiary w-6 shrink-0 self-center text-[0.6875rem] tabular-nums">
              {D.levelShort(level.levelIndex)}
            </span>
            {level.bins.map((bin) =>
              bin.locationCode === current ? (
                <span
                  key={bin.id}
                  aria-current="location"
                  title={bin.locationCode}
                  className="bg-ink-primary h-7 min-w-0 flex-1 rounded-[2px]"
                />
              ) : (
                <Link
                  key={bin.id}
                  href={hrefOf(bin.locationCode)}
                  title={bin.locationCode}
                  aria-label={D.locatorBin(bin.locationCode)}
                  className={cn(
                    "border-border-strong bg-bg-surface hover:bg-bg-muted focus-visible:ring-brand/30 h-7 min-w-0 flex-1 rounded-[2px] border outline-none focus-visible:ring-2",
                    !bin.usable && "opacity-40",
                  )}
                />
              ),
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
