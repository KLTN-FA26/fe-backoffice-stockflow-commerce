"use client";

import { useState } from "react";
import { cn } from "cn";
import { ChevronDown } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import type { LucideIcon } from "lucide-react";

export interface PageTabItem<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
  /** Số đếm cạnh nhãn (vd số PO); undefined = không hiện. */
  count?: number;
}

/**
 * Thanh tab dùng chung — kiểu gạch chân (như tab của Vercel): vạch kẻ mảnh suốt chiều ngang, tab
 * đang chọn chữ đậm màu + gạch dưới 2px màu chữ chính, tab khác chữ phụ, rê chuột thì đậm lên. Chỉ
 * chữ, không icon (`icon` giữ trong kiểu để chỗ gọi cũ không phải sửa). Không thêm `components/ui/tabs`
 * vì thư mục đó là shadcn nguyên bản (hook chặn sửa).
 *
 * Tab đang chọn do trang giữ — thường trên URL (`?tab=`, state-persistence.md). ARIA tablist + phím
 * mũi tên trái / phải (Mode A: thao tác không cần chuột). Đi cặp với `PageTabPanel` cùng `idPrefix`.
 *
 * `more`: tab ít dùng gom vào nút "Thêm" cuối thanh khi trang có quá nhiều tab cho 1440 px. Chọn một tab trong đó thì nút
 * mang tên tab ấy và gạch chân như tab đang chọn (thanh không dài thêm); phím mũi tên đi qua các tab trên thanh.
 */
export function PageTabs<T extends string>({
  tabs,
  value,
  onChange,
  idPrefix,
  ariaLabel,
  className,
  more = [],
}: {
  tabs: readonly PageTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  idPrefix: string;
  ariaLabel: string;
  className?: string;
  more?: readonly T[];
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const hidden = tabs.filter((t) => more.includes(t.value));
  const shown = tabs.filter((t) => !hidden.includes(t));
  const activeHidden = hidden.find((t) => t.value === value);
  const index = shown.findIndex((t) => t.value === value);
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "border-border-default text-ink-secondary mb-4 flex w-full items-end gap-1 border-b",
        className,
      )}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        if (!(e.target instanceof HTMLElement) || e.target.getAttribute("role") !== "tab") return;
        // Tab đang chọn nằm trong "Thêm" (index -1), nút đó đứng cuối: sang trái là tab hiện cuối cùng, sang phải là tab đầu
        const from = index < 0 && e.key === "ArrowLeft" ? shown.length : index;
        const next =
          shown[(from + (e.key === "ArrowRight" ? 1 : -1) + shown.length) % shown.length];
        if (!next) return;
        onChange(next.value);
        document.getElementById(`${idPrefix}-tab-${next.value}`)?.focus();
      }}
    >
      {shown.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            id={`${idPrefix}-tab-${tab.value}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`${idPrefix}-panel-${tab.value}`}
            data-state={active ? "active" : "inactive"}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.value)}
            className={cn(
              "focus-visible:ring-border-strong relative -mb-px inline-flex h-10 items-center justify-center gap-1.5 rounded-t-md px-3 text-sm whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none",
              // Gạch dưới tab đang chọn đè lên vạch kẻ của cả thanh
              "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full",
              active
                ? "text-ink-primary after:bg-ink-primary font-medium"
                : "hover:text-ink-primary after:bg-transparent",
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[0.625rem] font-semibold tabular-nums",
                  active ? "bg-brand text-ink-inverse" : "bg-bg-muted text-ink-tertiary",
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
      {hidden.length > 0 && (
        <Popover open={menuOpen} onOpenChange={setMenuOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              // Tab đang chọn nằm trong "Thêm": bảng nội dung trỏ `aria-labelledby` vào nút này
              id={activeHidden ? `${idPrefix}-tab-${activeHidden.value}` : undefined}
              role={activeHidden ? "tab" : undefined}
              aria-selected={activeHidden ? true : undefined}
              aria-controls={activeHidden ? `${idPrefix}-panel-${activeHidden.value}` : undefined}
              className={cn(
                "focus-visible:ring-border-strong relative -mb-px inline-flex h-10 items-center gap-1 rounded-t-md px-3 text-sm whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none",
                "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full",
                activeHidden
                  ? "text-ink-primary after:bg-ink-primary font-medium"
                  : "hover:text-ink-primary after:bg-transparent",
              )}
            >
              {activeHidden?.label ?? MORE_LABEL}
              <ChevronDown className="size-3.5" aria-hidden />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-56 p-1">
            {hidden.map((tab) => (
              <button
                key={tab.value}
                type="button"
                aria-current={tab.value === value ? "true" : undefined}
                className="hover:bg-bg-muted focus-visible:bg-bg-muted text-ink-primary flex w-full items-center justify-between gap-2 rounded-(--r-sm) px-2.5 py-1.5 text-left text-[0.8125rem] font-medium focus-visible:outline-none"
                onClick={() => {
                  setMenuOpen(false);
                  onChange(tab.value);
                }}
              >
                {tab.label}
                {tab.count !== undefined && (
                  <span className="text-ink-tertiary text-xs tabular-nums">{tab.count}</span>
                )}
              </button>
            ))}
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

const MORE_LABEL = "Thêm";

export function PageTabPanel({
  idPrefix,
  value,
  children,
}: {
  idPrefix: string;
  value: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={`${idPrefix}-panel-${value}`}
      aria-labelledby={`${idPrefix}-tab-${value}`}
    >
      {children}
    </div>
  );
}
