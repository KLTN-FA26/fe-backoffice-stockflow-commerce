"use client";

import { useState } from "react";
import { cn } from "cn";

import { PROGRESS_STEP_LABELS } from "@/constants/labels-progress";
import { PROGRESS_STEP_STATE_LABELS } from "@/constants/labels-quote-costing";

import { Button } from "@/components/ui/button";

import { Skeleton } from "./Skeleton";
import { stepWindow } from "./step-window";
import { StepFoldButton } from "./StepFoldButton";

import type { ProgressStepState } from "@/constants/quote-costing";
import type { ReactNode } from "react";

export interface ProgressStep {
  key: string;
  label: string;
  state: ProgressStepState;
  /** Dòng nhỏ dưới tên bước (mốc thời gian, người giữ, "2/3"); trang quyết định nội dung. */
  detail?: ReactNode;
  /** Chữ đỏ dưới bước (vd lý do vướng, "Quá hạn"). */
  alert?: string;
}

const BAR = {
  DONE: "bg-positive",
  CURRENT: "bg-accent",
  TODO: "bg-border-default",
  SKIPPED: "bg-muted-tone",
} as const satisfies Record<ProgressStepState, string>;

const TEXT = {
  DONE: "text-ink-secondary",
  CURRENT: "text-ink-primary font-semibold",
  TODO: "text-ink-tertiary",
  SKIPPED: "text-ink-tertiary line-through",
} as const satisfies Record<ProgressStepState, string>;

/**
 * Tiến độ nhiều bước mà mỗi bước tự mang trạng thái (xong / đang làm / chưa tới / bỏ qua) — khác `LifecycleSteps` (một chỉ
 * số "bước hiện tại"): BE có thể báo nhiều bước đang làm cùng lúc, nên không suy thứ tự. Mỗi bước một ô có vạch màu trên
 * đầu, cùng màu chấm của `LifecycleSteps`. Nhiều bước quá thì gập lại một hàng (`stepWindow`), bấm "+N bước" để xem
 * hết; bước đang làm và bước có chữ đỏ luôn hiện. Chỉ bố cục, không nghiệp vụ.
 */
export function ProgressSteps({ label, steps }: { label: string; steps: readonly ProgressStep[] }) {
  const [open, setOpen] = useState(false);
  const firstOpen = steps.findIndex((step) => step.state === "CURRENT" || step.state === "TODO");
  const fold = stepWindow(
    steps.length,
    firstOpen < 0 ? steps.length : firstOpen,
    steps.flatMap((step, index) => (step.state === "CURRENT" || step.alert ? [index] : [])),
  );
  const shown = open || !fold ? { from: 0, to: steps.length } : fold;
  const list = (
    <ol
      aria-label={label}
      className="grid min-w-0 flex-1 grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))] gap-x-2 gap-y-4"
    >
      {steps.map((step, index) => (
        <li
          key={step.key}
          aria-current={step.state === "CURRENT" ? "step" : undefined}
          hidden={index < shown.from || index >= shown.to}
          className="min-w-0"
        >
          <span aria-hidden className={cn("mb-2 block h-1 rounded-full", BAR[step.state])} />
          <span className={cn("block text-[0.8125rem] leading-tight", TEXT[step.state])}>
            {step.label}
          </span>
          <span className="sr-only">: {PROGRESS_STEP_STATE_LABELS[step.state]}</span>
          {step.detail && (
            <span className="text-ink-tertiary mt-1 block text-xs leading-snug tabular-nums">
              {step.detail}
            </span>
          )}
          {step.alert && (
            <span className="text-danger mt-0.5 block text-xs leading-tight font-medium">
              {step.alert}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
  if (!fold) return list;
  return (
    <div className="flex items-start gap-4">
      {list}
      <StepFoldButton
        hidden={steps.length - (fold.to - fold.from)}
        open={open}
        onToggle={() => setOpen(!open)}
      />
    </div>
  );
}

/** Khung chờ đúng hình `ProgressSteps`: một ô mỗi bước. */
export function ProgressStepsSkeleton({ count }: { count: number }) {
  return (
    <div
      role="status"
      aria-label={PROGRESS_STEP_LABELS.loading}
      className="grid grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))] gap-x-2 gap-y-4"
    >
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-10" />
      ))}
    </div>
  );
}

/** Lỗi tải gọn một dòng (câu do trang chọn, vd câu của BE) kèm "Thử lại" khi thử lại có ích. */
export function ProgressLoadError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <p role="alert" className="text-danger text-[0.8125rem]">
      {message}
      {onRetry && (
        <>
          {" "}
          <Button variant="link" size="sm" className="h-auto p-0" onClick={onRetry}>
            {PROGRESS_STEP_LABELS.retry}
          </Button>
        </>
      )}
    </p>
  );
}
