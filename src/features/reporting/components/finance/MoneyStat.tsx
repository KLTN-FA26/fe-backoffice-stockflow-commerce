import Link from "next/link";
import { cn } from "cn";

import { formatMoney } from "@/lib/format/money";

import { moneyDisplay } from "../../finance-selectors";

import type { ReactNode } from "react";

type Tone = "danger" | "warning" | "info" | "positive" | "neutral";

/** Vạch màu mảnh trên đầu ô (tín hiệu tông, không phải chữ — design-tokens: màu tươi chỉ cho chấm / viền). */
const TONE_BAR: Record<Tone, string> = {
  danger: "border-t-dot-danger",
  warning: "border-t-dot-warning",
  info: "border-t-dot-info",
  positive: "border-t-dot-positive",
  neutral: "border-t-border-strong",
};

const CARD_CLASS =
  "border-border-default bg-bg-surface hover:bg-bg-subtle focus-visible:bg-bg-subtle block min-w-0 rounded-[var(--card-radius)] border border-t-2 p-[var(--card-pad)] text-left shadow-[var(--card-shadow)] transition-colors outline-none";

/** Chỗ bấm của ô: sang một trang (`href`) hoặc mở ngăn / lọc ngay trên trang (`onSelect`, Sổ dòng tiền). */
export type MoneyStatTarget =
  { href: string; onSelect?: undefined } | { href?: undefined; onSelect: () => void };

/**
 * Ô số tiền bấm được (duyệt 05/12): nhãn, số RÚT GỌN lớn ("263,1 triệu" / "1,25 tỷ") và số ĐẦY ĐỦ nhỏ bên dưới
 * ("263.145.000 ₫"; dưới 1 triệu thì chỉ một dòng). Không dòng mô tả, không so kỳ trước. Cả ô là link tới danh sách các
 * dòng tạo nên số đó, hoặc (`onSelect`) nút mở chi tiết ngay trên trang. `amount = null` (chưa có số, vd chưa nhập số dư
 * đầu kỳ) hiện `emptyText` thay cho số — không bao giờ hiện 0 giả.
 */
export function MoneyStat({
  label,
  amount,
  emptyText,
  tone = "neutral",
  extra,
  className,
  href,
  onSelect,
}: {
  label: string;
  amount: number | null;
  /** Chữ thay cho số khi `amount` là `null`. */
  emptyText?: string;
  tone?: Tone;
  /** Dòng bổ sung đầy đủ dưới số (vd "Quá hạn 7.570.800 ₫" dưới "Còn nợ") — chỉ khi nghiệp vụ yêu cầu, không phải mô tả. */
  extra?: ReactNode;
  className?: string;
} & MoneyStatTarget) {
  const display =
    amount === null
      ? { short: emptyText ?? "", fullBelow: null }
      : moneyDisplay(amount, formatMoney(amount, "VND"));
  const { short, fullBelow } = display;
  const classes = cn(CARD_CLASS, TONE_BAR[tone], className);
  const content = (
    <>
      <p className="text-ink-secondary truncate text-xs font-medium">{label}</p>
      <p className="text-ink-primary mt-2 truncate font-[family-name:var(--font-mono)] text-xl leading-none font-semibold tracking-tight tabular-nums">
        {short}
      </p>
      {fullBelow && (
        <p className="text-ink-tertiary mt-1 truncate font-[family-name:var(--font-mono)] text-xs tabular-nums">
          {fullBelow}
        </p>
      )}
      {extra && (
        <p className="text-ink-secondary mt-1 truncate font-[family-name:var(--font-mono)] text-xs tabular-nums">
          {extra}
        </p>
      )}
    </>
  );
  const ariaLabel = `${label}: ${fullBelow ?? short}`;
  if (href !== undefined)
    return (
      <Link href={href} aria-label={ariaLabel} className={classes}>
        {content}
      </Link>
    );
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={ariaLabel}
      className={cn(classes, "w-full")}
    >
      {content}
    </button>
  );
}
