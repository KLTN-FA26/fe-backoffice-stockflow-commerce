"use client";

import { X } from "lucide-react";

import { BIN_PACKING_LABELS } from "@/constants";

import type { BinViewerCarton } from "./bin-scene";

const V = BIN_PACKING_LABELS.viewer;
const CARD =
  "border-border-default bg-bg-surface/95 absolute z-10 rounded-[var(--r-md)] border shadow-[var(--sh-sm)]";
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

/** Góc dưới-phải: thùng đang chọn (SKU + D × R × C) hoặc gợi ý bấm chọn. */
export function CartonInfoCard({
  carton,
  onClose,
}: {
  carton: BinViewerCarton | null;
  onClose: () => void;
}) {
  if (!carton) {
    return (
      <p className="text-ink-tertiary absolute right-2 bottom-2 z-10 text-[11px]">{V.pickHint}</p>
    );
  }
  return (
    <div role="status" className={`${CARD} right-2 bottom-2 w-64 p-3`}>
      <div className="mb-2 flex items-start justify-between gap-2">
        <p className={`text-ink-primary min-w-0 truncate text-[0.8125rem] font-semibold ${MONO}`}>
          {carton.label}
        </p>
        <button
          type="button"
          aria-label={V.closeCarton}
          onClick={onClose}
          className="text-ink-tertiary hover:text-ink-primary focus-visible:ring-border-strong -m-1 rounded p-1 outline-none focus-visible:ring-2"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
        <dt className="text-ink-tertiary">{V.cartonSize}</dt>
        <dd className={`text-ink-primary text-right ${MONO}`}>
          {V.cartonSizeValue(carton.lengthMm, carton.widthMm, carton.heightMm)}
        </dd>
      </dl>
    </div>
  );
}
