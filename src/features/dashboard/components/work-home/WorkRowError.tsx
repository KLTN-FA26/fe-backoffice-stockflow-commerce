"use client";

import { cn } from "cn";
import { RotateCw } from "lucide-react";

import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import { Button } from "@/components/ui/button";

import type { WorkRowState } from "../../work-home";

export const WORK_ROW_CLASS = "flex min-h-9 items-center gap-2.5 px-2 text-[0.8125rem]";

/** Hàng việc không đếm được: chỉ riêng hàng này báo lỗi, kèm "Thử lại"; các hàng khác vẫn có số. */
export function WorkRowError({ state }: { state: WorkRowState }) {
  const { label } = state.row;
  return (
    <li className={cn(WORK_ROW_CLASS, "text-ink-secondary")}>
      <span className="text-ink-primary min-w-0 flex-1 truncate" title={label}>
        {label}
      </span>
      <span className="shrink-0 text-xs">{L.error}</span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 shrink-0 px-2"
        aria-label={L.retryRow(label)}
        onClick={state.retry}
      >
        <RotateCw className="size-3.5" aria-hidden />
        {L.retry}
      </Button>
    </li>
  );
}
