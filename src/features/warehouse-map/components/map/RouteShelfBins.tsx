"use client";

import { UI_LABELS } from "@/constants";

import { BinLabel } from "./BinLabel";

import type { RouteMapTarget } from "../../route-line";
import type { ReactNode } from "react";
import type { LayoutShelf } from "@/features/warehouse-map/types";

const R = UI_LABELS.warehouseMap.route;
const P = UI_LABELS.warehouseMap.panel;
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

/** Kệ đang mở trong khung — mã kệ + các bin cần tới của nó (cho nút hành động cả kệ). */
export interface RouteShelfRef {
  code: string;
  binCodes: readonly string[];
}

/** Bin cần tới: viền xanh quanh tem + số điểm dừng; bin khác giữ tem thường. */
const TARGET_RING = "ring-dot-info rounded-(--r-sm) ring-2";

/**
 * Bin của kệ vừa bấm trên bản đồ lộ trình: tầng cao ở trên, mỗi bin là tem vị trí (QR + mã + Code 128, như nhãn dán
 * ngoài kho — BR-10). Bin cần tới có viền xanh, số điểm dừng và ghi chú (vd LPN thùng cần lấy); bấm → `onTargetClick`.
 */
export function RouteShelfBins({
  shelf,
  targets,
  onTargetClick,
  shelfAction,
}: {
  shelf: LayoutShelf;
  targets: readonly RouteMapTarget[];
  /** Bấm bin cần tới (vd mở hộp quét của thùng ở bin đó); vắng → chỉ xem. */
  onTargetClick?: (locationCode: string) => void;
  /** Nút hành động cả kệ (vd báo thiếu nhiều thùng của kệ) — chỉ hiện khi kệ có bin cần tới. */
  shelfAction?: (shelf: RouteShelfRef) => ReactNode;
}) {
  const byCode = new Map(targets.map((target) => [target.locationCode, target]));
  const levels = [...shelf.levels].sort((a, b) => b.levelIndex - a.levelIndex);
  const targetCodes = levels
    .flatMap((l) => l.bins)
    .map((b) => b.locationCode)
    .filter((code) => byCode.has(code));
  const count = targetCodes.length;
  return (
    <section
      aria-label={R.shelfTitle(shelf.code)}
      className="border-border-default bg-bg-surface space-y-2 rounded-(--card-radius) border p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-ink-primary text-[0.8125rem] font-semibold">
          {R.shelfTitle(shelf.code)}
          <span className="text-ink-secondary ml-2 font-normal">{R.shelfCount(count)}</span>
        </h4>
        {count > 0 && shelfAction?.({ code: shelf.code, binCodes: targetCodes })}
      </div>
      <ol className="space-y-1.5">
        {levels.map((level) => (
          <li key={level.id} className="flex items-start gap-2">
            <span className="text-ink-tertiary w-12 shrink-0 pt-1.5 text-[0.6875rem]">
              {P.level(level.levelIndex)}
            </span>
            <ul className="grid flex-1 grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-2">
              {level.bins.map((bin) => {
                const target = byCode.get(bin.locationCode);
                return (
                  <li key={bin.id} className="min-w-0 space-y-1">
                    <div className={`relative ${target ? TARGET_RING : ""}`}>
                      <BinLabel
                        code={bin.locationCode}
                        effectiveStatus={bin.effectiveStatus}
                        usable={bin.usable}
                      />
                      {target && (
                        <span className="bg-dot-info text-ink-inverse absolute -top-2 -left-2 z-10 flex size-5 items-center justify-center rounded-full text-[0.625rem] font-semibold tabular-nums">
                          {target.sequence}
                        </span>
                      )}
                      {target && onTargetClick && (
                        // Nút phủ cả tem: bấm chỗ nào cũng mở quét; QR / mã vạch vẫn giữ tên truy cập riêng
                        <button
                          type="button"
                          aria-label={R.binTarget(bin.locationCode, target.sequence)}
                          onClick={() => onTargetClick(bin.locationCode)}
                          className="hover:bg-dot-info/10 focus-visible:ring-border-strong absolute inset-0 z-10 rounded-(--r-sm) focus-visible:ring-2 focus-visible:outline-none"
                        />
                      )}
                    </div>
                    {target?.note && (
                      <p className={`text-ink-secondary truncate text-[0.6875rem] ${MONO}`}>
                        {target.note}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
