"use client";

import { cn } from "cn";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import { CodeText } from "@/components/shared/CodeText";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

import { workRowView } from "../../work-row-view";
import { WORK_ROW_CLASS, WorkRowError } from "./WorkRowError";

import type { WorkRowState } from "../../work-home";
import type { WorkRowAge } from "../../work-home-ages";
import type { WorkRowTone } from "../../work-row-view";

const DOT: Record<WorkRowTone, string> = {
  late: "bg-dot-danger",
  partlyLate: "bg-dot-danger",
  own: "bg-dot-info",
  waiting: "bg-border-strong",
  idle: "bg-border-strong",
};
const OWN_COUNT = "text-ink-primary text-[0.9375rem] font-semibold";
const COUNT: Record<WorkRowTone, string> = {
  late: "text-danger font-semibold",
  partlyLate: OWN_COUNT,
  own: OWN_COUNT,
  waiting: "text-ink-tertiary",
  idle: "text-ink-tertiary",
};

/**
 * Một hàng việc (~32px): nhãn · số (mono, tabular) · mũi tên; cả hàng là link tới danh sách đã lọc. Hàng chờ chỉ có một
 * chứng từ thì ghi tên chứng từ dưới nhãn và mở thẳng nó. Quá hạn có nhãn chữ + màu danger; chờ người khác in mờ; hàng 0
 * vẫn hiện "0" nhạt và vẫn mở được danh sách. Mức khẩn nằm cả trong tên truy cập (không chỉ bằng màu). Đang tải không bao
 * giờ hiện "0".
 */
export function WorkRow({ state }: { state: WorkRowState }) {
  if (state.status === "error") return <WorkRowError state={state} />;
  const { row, count } = state;
  const loading = state.status === "loading";
  const { href, name, tone, tag, item, age } = workRowView(state);
  const detail = item ?? row.hint;
  return (
    <li>
      <Link
        href={href}
        aria-label={name}
        aria-busy={loading || undefined}
        title={row.hint}
        className={cn(
          WORK_ROW_CLASS,
          "group hover:bg-bg-muted focus-visible:ring-border-strong rounded-[var(--r-sm)] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset motion-reduce:transition-none",
          detail && "py-1",
        )}
      >
        <span
          aria-hidden
          className={cn("size-1.5 shrink-0 rounded-full", loading ? "bg-border-strong" : DOT[tone])}
        />
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            tone === "waiting" || tone === "idle" ? "text-ink-secondary" : "text-ink-primary",
          )}
          title={row.label}
        >
          {row.label}
          {detail && (
            <span className="text-ink-secondary block truncate text-xs" title={detail}>
              <CodeText>{detail}</CodeText>
            </span>
          )}
        </span>
        {tag && (
          <Badge
            variant="destructive"
            className="h-4 rounded-[var(--r-sm)] px-1.5 text-[0.6875rem]"
            aria-hidden
          >
            {tag}
          </Badge>
        )}
        {age && <RowAge age={age} />}
        {loading ? (
          <Skeleton className="h-4 w-6" aria-hidden />
        ) : (
          <span className={cn("font-mono text-sm tabular-nums", COUNT[tone])}>{count}</span>
        )}
        <ChevronRight
          className="text-ink-tertiary group-hover:text-ink-primary size-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
          aria-hidden
        />
      </Link>
    </li>
  );
}

/** "3 ngày" của mục chờ lâu nhất; đỏ khi mục đó đã quá mốc nhắc, câu đủ nằm trong tooltip. */
function RowAge({ age: { text, late, deadlineDays } }: { age: WorkRowAge }) {
  const title = L.age.title(text);
  return (
    <span
      title={
        late > 0 && deadlineDays !== undefined
          ? `${title} · ${L.age.pastFollowUp(deadlineDays)}`
          : title
      }
      className={cn(
        "shrink-0 text-xs whitespace-nowrap tabular-nums",
        late > 0 ? "text-danger font-medium" : "text-ink-tertiary",
      )}
      aria-hidden
    >
      {text}
    </span>
  );
}
