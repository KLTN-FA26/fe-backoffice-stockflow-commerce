"use client";

import { useQueries } from "@tanstack/react-query";
import { ChevronRight, RotateCw } from "lucide-react";
import Link from "next/link";

import { DASHBOARD_QUERY_KEYS, WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { formatDateTime } from "@/lib/format/date";

import { Card } from "@/components/shared/Card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { fetchWorkQueueCount } from "../work-queue-api";
import { workQueueHref, workQueueRequestParams } from "../work-queues";

import type { WorkQueueCardDef, WorkQueueRow } from "../work-queues";

export const workQueueKeys = {
  row: (row: WorkQueueRow) =>
    [DASHBOARD_QUERY_KEYS.count, "work-queue", row.path, workQueueRequestParams(row)] as const,
};

const ROW =
  "flex min-h-9 items-center gap-3 rounded-[var(--r-sm)] px-2 py-1.5 text-sm transition-colors";

/** "HH:mm" giờ Việt Nam của lần tải mới nhất. */
function clockOf(epochMs: number): string {
  return formatDateTime(new Date(epochMs).toISOString()).slice(-5);
}

interface RowState {
  row: WorkQueueRow;
  count: number | undefined;
  isPending: boolean;
  isError: boolean;
  retry: () => void;
}

function QueueRow({ state }: { state: RowState }) {
  const { row, count } = state;
  const loading = state.isPending || count === undefined;
  if (state.isError) {
    return (
      <li className={`${ROW} text-ink-secondary`}>
        <span className="text-ink-primary min-w-0 flex-1 truncate">{row.label}</span>
        <span className="text-xs">{L.error}</span>
        <Button type="button" variant="ghost" size="sm" className="h-7 px-2" onClick={state.retry}>
          <RotateCw className="size-3.5" aria-hidden />
          {L.retry}
        </Button>
      </li>
    );
  }
  return (
    <li>
      <Link
        href={workQueueHref(row)}
        // Tên truy cập gồm cả số (aria-label thay nội dung link); đang tải thì nói "Đang tải" + aria-busy
        aria-label={L.openList(row.label, loading ? L.loading : String(count))}
        aria-busy={loading || undefined}
        className={`${ROW} hover:bg-bg-muted focus-visible:ring-border-strong outline-none focus-visible:ring-2`}
      >
        <span className="text-ink-primary min-w-0 flex-1 truncate">{row.label}</span>
        {/* Đang tải không bao giờ hiện "0" */}
        {loading ? (
          <Skeleton className="h-4 w-6" aria-hidden />
        ) : (
          <span className="text-ink-primary font-mono text-sm font-semibold tabular-nums">
            {count}
          </span>
        )}
        <ChevronRight className="text-ink-tertiary size-3.5 shrink-0" aria-hidden />
      </Link>
    </li>
  );
}

/**
 * Một thẻ việc của trang "Việc của bạn" (§E2): tiêu đề, các hàng nhãn · số · link, giờ cập nhật. Mỗi hàng một lệnh đếm
 * BE riêng; hàng lỗi có "Thử lại" riêng; mọi hàng đều 0 → "Không có việc cần xử lý". `rows` đã lọc theo quyền.
 */
export function WorkQueueCard({ card }: { card: WorkQueueCardDef }) {
  const results = useQueries({
    queries: card.rows.map((row) => ({
      queryKey: workQueueKeys.row(row),
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchWorkQueueCount(row, signal),
      ...QUERY_TIMES.dashboard,
    })),
  });
  const states: RowState[] = card.rows.map((row, index) => {
    const result = results[index];
    return {
      row,
      count: result?.data,
      isPending: result?.isPending ?? true,
      isError: result?.isError ?? false,
      retry: () => void result?.refetch(),
    };
  });
  const updatedAt = Math.max(0, ...results.map((result) => result.dataUpdatedAt));
  const allZero = states.every((state) => state.count === 0);
  const headingId = `work-queue-${card.key}`;

  return (
    <section aria-labelledby={headingId}>
      <Card className="flex h-full flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id={headingId} className="text-ink-primary text-[0.9375rem] font-semibold">
            {card.title}
          </h2>
          {updatedAt > 0 && (
            <span className="text-ink-tertiary shrink-0 text-xs">
              {L.updatedAt(clockOf(updatedAt))}
            </span>
          )}
        </div>
        {allZero ? (
          <p className="text-ink-secondary px-2 py-1.5 text-sm">{L.empty}</p>
        ) : (
          <ul className="-mx-2 flex flex-col">
            {states.map((state) => (
              <QueueRow key={state.row.key} state={state} />
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}
