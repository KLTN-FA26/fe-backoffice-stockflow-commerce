"use client";

import { BIN_PACKING_LABELS as L } from "@/constants";

import { ToneDot } from "@/components/shared/column-helpers";

import type { BinPackingLeft } from "@/lib/domain/bin-packing";

const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

/** Thùng BE không xếp được vào ô: thiếu kích thước (không tính) hoặc hết chỗ. Không có thùng nào → không vẽ. */
export function LeftCartons({ left }: { left: BinPackingLeft[] }) {
  if (left.length === 0) return null;
  return (
    <section className="space-y-1.5">
      <h3 className="text-ink-primary text-[0.8125rem] font-semibold">
        {L.leftTitle(left.length)}
      </h3>
      <ul className="border-border-default divide-y divide-(--table-line) rounded-(--card-radius) border">
        {left.map((carton) => (
          <li
            key={`${carton.lpn}-${carton.kind}`}
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[0.8125rem]"
          >
            <span className="min-w-0">
              <span className={`text-ink-primary ${MONO}`}>{carton.lpn}</span>
              <span className="text-ink-tertiary ml-2 text-xs">{L.kind[carton.kind]}</span>
            </span>
            <ToneDot
              tone={carton.reason === "NO_SPACE" ? "danger" : "muted"}
              label={L.leftReason[carton.reason]}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
