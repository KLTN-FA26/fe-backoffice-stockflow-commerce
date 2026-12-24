"use client";

import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { WAREHOUSE_FLOOR_LABELS as L } from "@/constants/warehouse-floor";

import { severityTone } from "../selectors";
import { FLOOR_LINK_CLASS, FloorRowList } from "./FloorSectionCard";

import type { FloorRow } from "./FloorSectionCard";

export interface QueueDef {
  key: string;
  title: string;
  section?: { count: number; severity: string };
  failed: boolean;
  rows: FloorRow[];
  viewAllHref?: string;
}

const BAR = { danger: "bg-dot-danger", warning: "bg-dot-warning", info: "bg-dot-info" } as const;

/**
 * Hàng đợi của kho trên một bảng: trái là các thanh so số việc giữa các hàng đợi (bấm để chọn), phải là việc của hàng
 * đợi đang chọn. Thay cho năm thẻ giống nhau — so được độ dồn việc trong một cái nhìn.
 */
export function QueueBoard({ queues }: { queues: QueueDef[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  if (queues.length === 0) return null;
  const selected =
    queues.find((q) => q.key === picked) ??
    queues.find((q) => (q.section?.count ?? 0) > 0) ??
    queues[0];
  const max = Math.max(1, ...queues.map((q) => q.section?.count ?? 0));
  const more = selected.section ? selected.section.count - selected.rows.length : 0;

  return (
    <section
      aria-label={L.groups.warehouse}
      className="bg-bg-surface border-border-default grid overflow-hidden rounded-[var(--card-radius)] border shadow-[var(--card-shadow)] lg:grid-cols-[minmax(16rem,22rem)_1fr]"
    >
      <div className="border-border-default flex flex-col gap-1 border-b p-4 lg:border-r lg:border-b-0">
        <h2 className="text-ink-primary px-2 pt-1 pb-2 text-sm font-semibold">{L.queues.title}</h2>
        <ul aria-label={L.queues.pick} className="flex flex-col gap-2">
          {queues.map((q) => {
            const active = q.key === selected.key;
            const count = q.section?.count ?? 0;
            return (
              <li key={q.key}>
                <button
                  type="button"
                  // Nút chọn hàng đợi (không phải tab ARIA): Tab đi qua từng nút, Enter/Space chọn
                  aria-pressed={active}
                  aria-controls="floor-queue-panel"
                  onClick={() => setPicked(q.key)}
                  className={`flex min-h-12 w-full flex-col gap-1.5 rounded-[var(--r-md)] px-2 py-2 text-left transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-strong)] ${active ? "bg-bg-muted" : "hover:bg-bg-muted/60"}`}
                >
                  <span className="flex items-center justify-between gap-2 text-sm">
                    <span className={`text-ink-primary ${active ? "font-semibold" : ""}`}>
                      {q.title}
                    </span>
                    {q.failed ? (
                      <TriangleAlert
                        className="text-dot-warning size-3.5"
                        aria-label={L.sectionFailed}
                      />
                    ) : (
                      <span className="text-ink-primary font-display text-lg font-semibold tabular-nums">
                        {count}
                      </span>
                    )}
                  </span>
                  <span aria-hidden className="bg-bg-muted block h-1.5 w-full rounded-full">
                    {q.section && (
                      <span
                        className={`block h-full rounded-full ${BAR[severityTone(q.section.severity)]}`}
                        style={{ width: `${(count / max) * 100}%` }}
                      />
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div
        id="floor-queue-panel"
        role="region"
        aria-label={selected.title}
        className="flex flex-col gap-2 p-4"
      >
        <h3 className="text-ink-primary pt-1 text-sm font-semibold">{selected.title}</h3>
        {selected.failed ? (
          <p className="text-ink-secondary flex items-center gap-2 py-2 text-sm">
            <TriangleAlert className="text-dot-warning size-3.5" aria-hidden />
            {L.sectionFailed}
          </p>
        ) : selected.rows.length === 0 ? (
          <p className="text-ink-secondary py-2 text-sm">{L.empty}</p>
        ) : (
          <FloorRowList rows={selected.rows} />
        )}
        {!selected.failed && (more > 0 || selected.viewAllHref) && (
          <div className="text-ink-secondary mt-auto flex items-center justify-between text-[0.8125rem]">
            <span>{more > 0 ? L.more(more) : null}</span>
            {selected.viewAllHref && (
              <Link href={selected.viewAllHref} className={FLOOR_LINK_CLASS}>
                {L.viewAll}
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
