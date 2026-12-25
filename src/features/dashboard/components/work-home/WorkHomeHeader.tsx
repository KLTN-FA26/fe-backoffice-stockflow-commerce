"use client";

import { RotateCw } from "lucide-react";

import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import { formatDateTime } from "@/lib/format/date";

import { Button } from "@/components/ui/button";

import type { ReactNode } from "react";
import type { WorkCounts } from "../../use-work-counts";

interface WorkHomeHeaderProps {
  /** Dòng tóm tắt (số việc · quá hạn · chờ người khác · phạm vi). */
  summary: ReactNode;
  /** Lần tải thành công cũ nhất của trang; 0 = chưa có. */
  updatedAt: number;
  /** Nút phụ ở cuối dòng (vd "Về trang quản trị"). */
  extra?: ReactNode;
  /** Nút "Làm mới" ngay trên dòng: trang của kho, sản xuất và quản trị; ba hồ sơ văn phòng dùng nút chung ở đầu màn. */
  refresh?: WorkCounts["refresh"] | undefined;
}

/** "HH:mm" giờ Việt Nam. */
const clockOf = (epochMs: number) => formatDateTime(new Date(epochMs).toISOString()).slice(-5);

/** Một dòng đầu trang: "Việc của bạn" + tóm tắt; bên phải MỘT giờ cập nhật. */
export function WorkHomeHeader({ summary, updatedAt, extra, refresh }: WorkHomeHeaderProps) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
      {/* Ngoại lệ của chủ dự án (mockup Kiểu C duyệt 2026-12-02) với luật Mode A "không tiêu đề hiển thị" */}
      <h2 id="work-home-title" className="text-ink-primary text-base font-semibold">
        {L.title}
      </h2>
      <p className="text-ink-secondary min-w-0 text-[0.8125rem]">{summary}</p>
      <span className="text-ink-tertiary ml-auto flex items-center gap-1 text-xs">
        {updatedAt > 0 && <span>{L.updatedAt(clockOf(updatedAt))}</span>}
        {extra}
        {refresh && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-ink-secondary h-7 px-2"
            disabled={refresh.busy}
            aria-label={refresh.busy ? L.refreshing : L.refresh}
            onClick={refresh.run}
          >
            <RotateCw
              className={`size-3.5 ${refresh.busy ? "animate-spin motion-reduce:animate-none" : ""}`}
              aria-hidden
            />
            {L.refresh}
          </Button>
        )}
      </span>
    </div>
  );
}
