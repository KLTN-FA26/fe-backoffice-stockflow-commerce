import Link from "next/link";
import { cn } from "cn";
import { ArrowUpRight, type LucideIcon } from "lucide-react";

import { StatDelta } from "./StatDelta";

import type { ReactNode } from "react";
import type { StatChange } from "./StatDelta";

export type StatTone = "positive" | "info" | "warning" | "danger" | "special" | "neutral";

/** Thang `--dot-*` (tươi) chỉ cho icon — chữ / số vẫn màu ink (design-tokens: Chấm trạng thái). */
const TONE_ICON: Record<StatTone, string> = {
  positive: "text-dot-positive bg-dot-positive/10",
  info: "text-dot-info bg-dot-info/10",
  warning: "text-dot-warning bg-dot-warning/10",
  danger: "text-dot-danger bg-dot-danger/10",
  special: "text-dot-special bg-dot-special/10",
  neutral: "text-ink-tertiary bg-bg-muted",
};

/**
 * Dải số liệu gọn kiểu Vercel: MỘT khung bo 8px + bóng nhẹ, các ô ngăn bằng vạch mảnh. Số cột qua
 * `columns` (vd `grid-cols-3 xl:grid-cols-6`). Ô là `StatCell`.
 *
 * Vạch là viền phải / dưới của từng ô; lưới lệch -1px để viền ở cột cuối / hàng cuối bị khung cắt đi.
 * Ô trống ở hàng cuối (số ô không chia hết số cột) chỉ là nền trắng — không lộ mảng xám như khi vẽ
 * vạch bằng `gap-px` trên nền khung.
 */
export function StatStrip({
  columns,
  className,
  children,
}: {
  columns: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "border-border-default bg-bg-surface overflow-hidden rounded-[var(--card-radius)] border shadow-[var(--card-shadow)]",
        className,
      )}
    >
      <div className={cn("-mr-px -mb-px grid", columns)}>{children}</div>
    </div>
  );
}

interface StatCellProps {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
  tone?: StatTone;
  /** Có → cả ô là link, hover hiện mũi tên ↗. */
  href?: string;
  /** `text` ngắn (vd "+35,8%") ở góc phải hàng nhãn; `hint` (vd "so với kỳ trước") là tooltip. */
  delta?: StatChange;
  /** Số tiền → font mono; số đếm dùng font display. */
  mono?: boolean;
  /** What the figure leaves out or holds ("Chưa gồm đợt ký 13.365.000 ₫"), on a line of its own under it. */
  note?: string | undefined;
  /** Chú thích khi rê chuột (vd lý do không tải được). */
  title?: string;
}

/** Một ô trong `StatStrip`: nhãn một dòng trên cùng, hàng dưới là icon tone + số (cao ~66px). */
export function StatCell({
  label,
  value,
  icon: Icon,
  tone = "neutral",
  href,
  delta,
  mono = false,
  note,
  title,
}: StatCellProps) {
  const body = (
    <>
      <div className="flex min-w-0 items-center justify-between gap-2">
        <p className="text-ink-secondary truncate text-xs font-medium">{label}</p>
        {delta && <StatDelta {...delta} />}
      </div>
      <div className="mt-2 flex min-w-0 items-center gap-2">
        {Icon && (
          <span
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-[var(--r-sm)]",
              TONE_ICON[tone],
            )}
          >
            <Icon className="size-3.5" aria-hidden />
          </span>
        )}
        <span
          className={cn(
            "text-ink-primary truncate text-xl leading-none font-semibold tracking-tight tabular-nums",
            mono ? "font-[family-name:var(--font-mono)]" : "font-[family-name:var(--font-display)]",
          )}
        >
          {value}
        </span>
        {href && (
          <ArrowUpRight
            className="text-ink-tertiary ml-auto size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
            aria-hidden
          />
        )}
      </div>
      {note && <p className="text-ink-secondary mt-1.5 text-xs">{note}</p>}
    </>
  );
  const cell = "border-(--table-line) block min-w-0 border-r border-b px-3.5 py-3";
  return href ? (
    <Link
      href={href}
      title={title ?? label}
      className={cn(
        cell,
        "group hover:bg-bg-subtle focus-visible:bg-bg-subtle focus-visible:ring-ring transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset",
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={cell} title={title ?? label}>
      {body}
    </div>
  );
}
