"use client";

import { useId, useState } from "react";
import { cn } from "cn";
import { ChevronDown, ChevronRight, ChevronUp } from "lucide-react";

import type { ReactNode } from "react";

/**
 * Nút "Xem thêm … ▾" của nội dung PHỤ thu gọn mặc định (backoffice-erp-ui mục 15): lời giải thích, danh sách lựa chọn
 * dài, thông tin ít xem. Mục chính của trang không bao giờ thu gọn. `open` / `onOpenChange` do nơi dùng giữ; `controls`
 * là id vùng được mở (`aria-controls`). Mở ra thì nhãn đổi thành `openLabel` (mặc định "Thu gọn").
 */
export function MoreToggle({
  label,
  openLabel = "Thu gọn",
  open,
  onOpenChange,
  controls,
  className,
}: {
  label: string;
  openLabel?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  controls?: string;
  className?: string;
}) {
  const Icon = open ? ChevronUp : ChevronDown;
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={() => onOpenChange(!open)}
      className={cn(
        "text-accent-text hover:text-ink-primary focus-visible:ring-brand/30 inline-flex items-center gap-1 rounded-[var(--r-sm)] text-[0.8125rem] font-medium outline-none focus-visible:ring-2",
        className,
      )}
    >
      {open ? openLabel : label}
      <Icon className="size-3.5" aria-hidden />
    </button>
  );
}

/**
 * Một dòng thu gọn "Tiêu đề ▸" đứng trên nội dung phụ (bảng chi tiết theo xe / theo kiện…): đóng mặc định, bấm dòng để mở
 * (▾). Nội dung chỉ được dựng khi mở.
 */
export function CollapsibleRow({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const Icon = open ? ChevronDown : ChevronRight;
  return (
    <section>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="border-border-default bg-bg-surface text-ink-primary hover:bg-bg-subtle focus-visible:ring-brand/30 flex w-full items-center justify-between gap-2 rounded-(--card-radius) border px-4 py-2.5 text-left text-sm font-medium outline-none focus-visible:ring-2"
      >
        {title}
        <Icon className="text-ink-tertiary size-4 shrink-0" aria-hidden />
      </button>
      <div id={panelId} hidden={!open} className="pt-3">
        {open && children}
      </div>
    </section>
  );
}
