"use client";

import { RotateCw } from "lucide-react";

import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import { formatDateTime } from "@/lib/format/date";

import { Button } from "@/components/ui/button";

import type { ReactNode } from "react";

interface WorkHomeHeaderProps {
  /** Dòng tóm tắt (số việc · quá hạn · chờ người khác · phạm vi). */
  summary: ReactNode;
  /** Lần tải thành công cũ nhất của trang; 0 = chưa có. */
  updatedAt: number;
  isRefreshing: boolean;
  onRefresh: () => void;
  /** Nút phụ cạnh "Làm mới" (vd "Về trang quản trị"). */
  extra?: ReactNode;
}

/** "HH:mm" giờ Việt Nam. */
const clockOf = (epochMs: number) => formatDateTime(new Date(epochMs).toISOString()).slice(-5);

/** Một dòng đầu trang: "Việc của bạn" + tóm tắt; bên phải MỘT giờ cập nhật và MỘT nút "Làm mới" cho cả trang. */
export function WorkHomeHeader({
  summary,
  updatedAt,
  isRefreshing,
  onRefresh,
  extra,
}: WorkHomeHeaderProps) {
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
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-ink-secondary h-7 px-2"
          disabled={isRefreshing}
          aria-label={isRefreshing ? L.refreshing : L.refresh}
          onClick={onRefresh}
        >
          <RotateCw
            className={`size-3.5 ${isRefreshing ? "animate-spin motion-reduce:animate-none" : ""}`}
            aria-hidden
          />
          {L.refresh}
        </Button>
      </span>
    </div>
  );
}
