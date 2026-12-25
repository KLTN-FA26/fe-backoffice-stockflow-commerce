"use client";

import { cn } from "cn";

import type { ReactNode } from "react";

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

/**
 * Chọn một trong 2–4 giá trị cố định, hiện sẵn tất cả (một lần bấm) thay cho danh sách thả (UX audit R2). Là nhóm nút
 * chọn tròn (`role="radiogroup"`): một điểm dừng Tab, ←/→/↑/↓ đổi lựa chọn. Không chứa nghiệp vụ — nhãn và giá trị do
 * nơi dùng đưa vào. Quá 4 giá trị hoặc nhãn dài thì dùng `Select`. `pill`: đứng ở thanh lọc của danh sách (`ListToolbar.tools`)
 * nên cao, bo tròn và tô màu như nút chọn nhanh trạng thái, nút "Bộ lọc" bên cạnh.
 */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
  labelledBy,
  disabled,
  columns,
  pill = false,
  className,
  ...aria
}: {
  value: T | undefined;
  onChange: (value: T) => void;
  options: readonly SegmentedOption<T>[];
  /** Tên nhóm cho trình đọc màn hình (hoặc `labelledBy` trỏ vào nhãn đã có trên trang). */
  label?: string;
  labelledBy?: string;
  disabled?: boolean;
  /** Xếp lưới đều `columns` cột, giãn hết chiều ngang (cột hẹp không đủ một hàng). Vắng → một hàng, tự xuống dòng. */
  columns?: number;
  /** Dáng nút của thanh lọc danh sách. */
  pill?: boolean;
  className?: string;
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const enabled = options.filter((option) => !option.disabled);
  // The checked option, or the first usable one when nothing is checked or the checked one is disabled
  const checkedOption = options.find((option) => option.value === value && !option.disabled);
  const tabStop = checkedOption ?? enabled[0];
  const move = (group: HTMLElement | null, from: number, step: 1 | -1) => {
    for (let i = 1; i <= options.length; i += 1) {
      const at = (from + step * i + options.length * i) % options.length;
      const next = options[at];
      if (next && !next.disabled) {
        onChange(next.value);
        // Focus đi theo lựa chọn (mẫu radiogroup của WAI-ARIA)
        group?.querySelectorAll<HTMLElement>('[role="radio"]')[at]?.focus();
        return;
      }
    }
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-labelledby={labelledBy}
      aria-disabled={disabled || undefined}
      style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
      className={cn(
        "border-border-default bg-bg-surface gap-0.5 border p-0.5",
        pill ? "h-8 items-center rounded-full shadow-(--control-shadow)" : "rounded-[var(--r-md)]",
        columns ? "grid w-full" : cn("inline-flex max-w-full", !pill && "flex-wrap"),
        className,
      )}
      {...aria}
    >
      {options.map((option, index) => {
        const checked = option.value === value;
        const off = disabled || option.disabled;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            disabled={off}
            // Một điểm dừng Tab cho cả nhóm: nút đang chọn (hoặc nút đầu dùng được khi chưa chọn)
            tabIndex={option === tabStop ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                event.preventDefault();
                move(event.currentTarget.parentElement, index, 1);
              } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                event.preventDefault();
                move(event.currentTarget.parentElement, index, -1);
              }
            }}
            className={cn(
              "px-3 text-[0.8125rem] font-medium transition-colors outline-none",
              "focus-visible:ring-brand/30 focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50",
              pill
                ? cn(
                    "h-full rounded-full whitespace-nowrap",
                    checked
                      ? "bg-info/10 text-accent-text"
                      : "text-ink-secondary hover:bg-bg-muted hover:text-ink-primary",
                  )
                : cn(
                    "min-h-8 rounded-[var(--r-sm)] border",
                    checked
                      ? "border-accent text-ink-primary bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]"
                      : "text-ink-secondary hover:bg-bg-muted border-transparent",
                  ),
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
