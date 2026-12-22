"use client";

import { cn } from "cn";
import { ChevronRight, RotateCw } from "lucide-react";
import Link from "next/link";

import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { overdueNote } from "../../work-home";
import { workQueueHref } from "../../work-queue-row";

import type { WorkRowState } from "../../work-home";

const ROW = "flex min-h-9 items-center gap-2.5 px-2 text-[0.8125rem]";

/**
 * Một hàng việc (~32px): nhãn · số (mono, tabular) · mũi tên; cả hàng là link tới danh sách đã lọc. Quá hạn có nhãn
 * "quá hạn" + số màu danger; chờ người khác in mờ; hàng 0 vẫn hiện "0" nhạt và vẫn mở được danh sách. Mức khẩn nằm cả
 * trong tên truy cập (không chỉ bằng màu). Đang tải không bao giờ hiện "0"; lỗi chỉ ở riêng hàng này, kèm "Thử lại".
 */
export function WorkRow({ state }: { state: WorkRowState }) {
  const { row, placement, count } = state;
  // Hàng có hạn do BE nói (HOP-DONG-API-A §3) mà mục lâu nhất đã quá mốc → cùng kiểu quá hạn của hàng quá hạn
  const pastDue = !!state.age?.overdue && count !== 0;
  const overdue = placement?.kind === "overdue" || pastDue;
  const waiting = placement?.kind === "waiting" && !pastDue;
  if (state.status === "error") {
    return (
      <li className={cn(ROW, "text-ink-secondary")}>
        <span className="text-ink-primary min-w-0 flex-1 truncate" title={row.label}>
          {row.label}
        </span>
        <span className="shrink-0 text-xs">{L.error}</span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 shrink-0 px-2"
          aria-label={L.retryRow(row.label)}
          onClick={state.retry}
        >
          <RotateCw className="size-3.5" aria-hidden />
          {L.retry}
        </Button>
      </li>
    );
  }
  const loading = state.status === "loading";
  // Nhãn đã nói "quá hạn" thì không thêm thẻ / chữ "quá hạn" lần nữa
  const tag = pastDue ? L.overdueTag : overdueNote(state);
  // Tuổi chỉ hiện khi hàng có việc (BE trả `null` cho hàng trống; số đếm riêng có thể đã về 0 trước)
  const age = !loading && count !== 0 ? state.age : undefined;
  const note = [overdue ? tag : waiting ? L.waitingNote : undefined, age && L.age.note(age.text)]
    .filter(Boolean)
    .join(", ");
  return (
    <li>
      <Link
        href={workQueueHref(row)}
        aria-label={L.openList(row.label, loading ? L.loading : String(count), note || undefined)}
        aria-busy={loading || undefined}
        title={row.hint}
        className={cn(
          ROW,
          "group hover:bg-bg-muted focus-visible:ring-border-strong rounded-[var(--r-sm)] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset motion-reduce:transition-none",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            // Chấm báo hàng còn việc: quá hạn đỏ, việc của mình xanh; hàng 0 / chờ người khác chỉ là vòng mờ
            !loading && count !== 0 && overdue && "bg-dot-danger",
            !loading && count !== 0 && !overdue && !waiting && "bg-dot-info",
            (loading || count === 0 || waiting) && "bg-border-strong",
          )}
        />
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            waiting || (!loading && count === 0) ? "text-ink-secondary" : "text-ink-primary",
          )}
          title={row.label}
        >
          {row.label}
          {row.hint && <span className="text-ink-secondary block text-xs">{row.hint}</span>}
        </span>
        {tag && count !== 0 && (
          <Badge
            variant="destructive"
            className="h-4 rounded-[var(--r-sm)] px-1.5 text-[0.6875rem]"
            aria-hidden
          >
            {L.overdueTag}
          </Badge>
        )}
        {age && (
          <span
            title={
              pastDue && age.deadlineDays !== undefined
                ? `${L.age.title(age.text)} · ${L.age.pastFollowUp(age.deadlineDays)}`
                : L.age.title(age.text)
            }
            className={cn(
              "shrink-0 text-xs whitespace-nowrap tabular-nums",
              pastDue ? "text-danger font-medium" : "text-ink-tertiary",
            )}
            aria-hidden
          >
            {age.text}
          </span>
        )}
        {loading ? (
          <Skeleton className="h-4 w-6" aria-hidden />
        ) : (
          <span
            className={cn(
              "font-mono text-sm tabular-nums",
              // Hàng 0 vẫn hiện (đã kiểm, không có việc) nhưng nhạt; hàng có việc giữ nổi bật
              count === 0 && "text-ink-tertiary",
              count !== 0 && overdue && "text-danger font-semibold",
              count !== 0 && waiting && "text-ink-tertiary",
              count !== 0 &&
                !overdue &&
                !waiting &&
                "text-ink-primary text-[0.9375rem] font-semibold",
            )}
          >
            {count}
          </span>
        )}
        <ChevronRight
          className="text-ink-tertiary group-hover:text-ink-primary size-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
          aria-hidden
        />
      </Link>
    </li>
  );
}
