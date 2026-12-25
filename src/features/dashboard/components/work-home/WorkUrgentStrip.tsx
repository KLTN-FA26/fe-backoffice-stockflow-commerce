import { TriangleAlert } from "lucide-react";
import Link from "next/link";

import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import { workRowView } from "../../work-row-view";

import type { WorkRowState } from "../../work-home";

/**
 * Dải "Làm ngay": chỉ các hàng quá hạn có việc, mỗi hàng một chip "nhãn số" mở đúng chỗ hàng đó mở. Nhấn danger nhẹ (viền
 * trái + chip nền nhạt), chữ "Làm ngay" và icon cảnh báo nói mức khẩn bằng chữ — không chỉ bằng màu.
 */
export function WorkUrgentStrip({ rows }: { rows: readonly WorkRowState[] }) {
  return (
    <section
      aria-labelledby="work-urgent-title"
      className="bg-bg-surface border-danger/30 border-l-danger mb-3 flex flex-wrap items-center gap-2 rounded-[var(--card-radius)] border border-l-2 px-3 py-2 shadow-(--card-shadow)"
    >
      <h3
        id="work-urgent-title"
        className="text-danger flex items-center gap-1.5 text-[0.8125rem] font-semibold"
      >
        <TriangleAlert className="text-dot-danger size-3.5" aria-hidden />
        {L.urgent.title}
      </h3>
      <ul className="flex flex-wrap gap-2" aria-label={L.urgent.region}>
        {rows
          .map((state) => ({ state, view: workRowView(state) }))
          .map(({ state, view }) => (
            <li key={state.row.key}>
              <Link
                href={view.href}
                aria-label={view.name}
                title={view.item}
                className="border-danger/30 bg-danger/5 hover:bg-danger/10 focus-visible:ring-border-strong text-ink-primary inline-flex items-center gap-2 rounded-[var(--r-sm)] border px-2.5 py-1 text-[0.8125rem] transition-colors outline-none focus-visible:ring-2 motion-reduce:transition-none"
              >
                {state.row.label}
                <span className="text-danger font-mono text-sm font-semibold tabular-nums">
                  {state.count}
                </span>
              </Link>
            </li>
          ))}
      </ul>
    </section>
  );
}
