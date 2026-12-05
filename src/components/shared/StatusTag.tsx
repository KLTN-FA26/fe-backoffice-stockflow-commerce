import { cn } from "cn";

import type { ReactNode } from "react";

const TONE = {
  neutral: "border-border-default bg-bg-muted text-ink-secondary",
  warning: "border-warning/30 bg-warning/10 text-warning-ink",
  positive: "border-positive/30 bg-positive/10 text-positive-ink",
  danger: "border-danger/30 bg-danger/10 text-danger",
} as const;

/**
 * Nhãn trạng thái 1–3 chữ ("Chưa có toạ độ", "Còn thiếu 2", "Xong") thay cho câu giải thích trên màn hình (quy tắc của chủ
 * dự án 04/12: không câu dài, không công thức). Chỉ dùng token màu có sẵn.
 */
export function StatusTag({
  tone = "neutral",
  className,
  children,
}: {
  tone?: keyof typeof TONE;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-(--r-sm) border px-1.5 py-px text-[0.6875rem] font-medium whitespace-nowrap",
        TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
