import { ChevronRight, TriangleAlert } from "lucide-react";
import Link from "next/link";

import { WAREHOUSE_FLOOR_LABELS as L } from "@/constants/warehouse-floor";

import { Card } from "@/components/shared/Card";
import { CodeText } from "@/components/shared/CodeText";

import { severityTone } from "../selectors";

import type { ReactNode } from "react";
import type { FloorTone } from "../selectors";

export interface FloorRow {
  key: string;
  href?: string;
  /** Dòng làm thẻ thành CRITICAL → tô đỏ. */
  urgent?: boolean;
  title: ReactNode;
  meta?: ReactNode;
  aside?: ReactNode;
  /** Hình phụ dưới dòng (thanh tiến độ, mốc thời gian). */
  extra?: ReactNode;
}

const DOT: Record<FloorTone, string> = {
  danger: "bg-dot-danger",
  warning: "bg-dot-warning",
  info: "bg-dot-info",
};

// Thẻ lớn, dòng cao ≥ 44px — bấm được bằng găng tay trên máy tính bảng
const ROW =
  "flex min-h-11 items-center gap-3 rounded-[var(--r-sm)] px-2 py-1.5 text-[0.8125rem] transition-colors";
const FOCUS = "focus-visible:ring-border-strong outline-none focus-visible:ring-2";
/** Link "Xem tất cả": vùng bấm 44px, có viền focus — dùng chung cho thẻ và bảng hàng đợi. */
export const FLOOR_LINK_CLASS = `text-accent-text -mr-2 inline-flex min-h-11 items-center rounded-[var(--r-sm)] px-2 text-[0.8125rem] font-medium hover:underline ${FOCUS}`;

function RowBody({ row }: { row: FloorRow }) {
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-ink-primary truncate font-medium">{row.title}</span>
        {row.meta && (
          <span className="text-ink-secondary truncate text-xs">
            {typeof row.meta === "string" ? <CodeText>{row.meta}</CodeText> : row.meta}
          </span>
        )}
        {row.extra && <span className="mt-1.5 block">{row.extra}</span>}
      </span>
      {row.aside && <span className="shrink-0">{row.aside}</span>}
      {row.href && <ChevronRight className="text-ink-tertiary size-3.5 shrink-0" aria-hidden />}
    </>
  );
}

/** Danh sách dòng việc — dùng trong thẻ và trong bảng hàng đợi (không bọc khung riêng). */
export function FloorRowList({ rows }: { rows: FloorRow[] }) {
  return (
    <ul className="-mx-2 flex flex-col gap-1">
      {rows.map((row) => {
        const tone = row.urgent ? "bg-danger/8" : "";
        return (
          <li key={row.key} data-urgent={row.urgent || undefined}>
            {row.href ? (
              <Link href={row.href} className={`${ROW} ${tone} hover:bg-bg-muted ${FOCUS}`}>
                <RowBody row={row} />
              </Link>
            ) : (
              <div className={`${ROW} ${tone}`}>
                <RowBody row={row} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

interface FloorSectionCardProps {
  id: string;
  title: string;
  section?: { count: number; severity: string };
  failed: boolean;
  rows: FloorRow[];
  viewAllHref?: string;
}

/**
 * Một thẻ danh sách (`Section`): tiêu đề + tổng số việc (màu theo `severity`) + vài dòng. Thẻ vắng mặt (không có quyền)
 * → không vẽ, không hiện "0"; thẻ trong `failedSections` → báo lỗi nhỏ, các thẻ khác vẫn hiện.
 */
export function FloorSectionCard({
  id,
  title,
  section,
  failed,
  rows,
  viewAllHref,
}: FloorSectionCardProps) {
  if (!section && !failed) return null;
  const headingId = `floor-${id}`;
  const more = section ? section.count - rows.length : 0;
  return (
    <section aria-labelledby={headingId}>
      <Card className="flex h-full flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 id={headingId} className="text-ink-primary text-sm font-semibold">
            {title}
          </h3>
          {section && (
            <span className="text-ink-primary font-display inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums">
              <span
                aria-hidden
                className={`size-2 rounded-full ${DOT[severityTone(section.severity)]}`}
              />
              {section.count}
            </span>
          )}
        </div>
        {failed ? (
          <p className="text-ink-secondary flex items-center gap-2 py-1.5 text-sm">
            <TriangleAlert className="text-dot-warning size-3.5" aria-hidden />
            {L.sectionFailed}
          </p>
        ) : rows.length === 0 ? (
          <p className="text-ink-secondary py-1.5 text-sm">{L.empty}</p>
        ) : (
          <FloorRowList rows={rows} />
        )}
        {!failed && (more > 0 || viewAllHref) && (
          <div className="text-ink-secondary mt-auto flex items-center justify-between gap-2 text-[0.8125rem]">
            <span>{more > 0 ? L.more(more) : null}</span>
            {viewAllHref && (
              <Link href={viewAllHref} className={FLOOR_LINK_CLASS}>
                {L.viewAll}
              </Link>
            )}
          </div>
        )}
      </Card>
    </section>
  );
}
