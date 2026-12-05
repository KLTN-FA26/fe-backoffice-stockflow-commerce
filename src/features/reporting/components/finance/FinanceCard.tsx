"use client";

import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";

import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import type { ReactNode } from "react";

const L = FINANCE_REPORT_LABELS;

/** Lỗi tải: câu báo + "Thử lại" — không bao giờ hiện số 0 thay cho dữ liệu không tải được. */
export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="text-danger flex flex-wrap items-center gap-2 text-sm">
      {L.loadError}
      <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={onRetry}>
        {L.retry}
      </Button>
    </div>
  );
}

/** Khung một khối của màn tài chính: tiêu đề + (đang tải → khung chờ · lỗi → báo và thử lại · còn lại → nội dung). */
export function FinanceCard({
  title,
  isPending,
  isError,
  onRetry,
  skeletonClass = "h-[200px]",
  aside,
  children,
}: {
  title: string;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  skeletonClass?: string;
  /** Ghi chú nhỏ cạnh tiêu đề (vd "Đơn vị: triệu đồng"). */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="border-border-default bg-bg-surface min-w-0 rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-[var(--card-shadow)]"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-ink-primary text-[0.875rem] font-semibold">{title}</h3>
        {aside}
      </div>
      {isPending ? (
        <Skeleton className={`${skeletonClass} w-full`} aria-busy="true" />
      ) : isError ? (
        <LoadFailed onRetry={onRetry} />
      ) : (
        children
      )}
    </section>
  );
}
