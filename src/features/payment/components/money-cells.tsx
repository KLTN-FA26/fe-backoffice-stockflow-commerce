import { cn } from "cn";

import { formatMoney } from "@/lib/format";

import { MONO } from "./copy";

export function MoneyCell({
  amount,
  currency,
  plain = false,
}: {
  amount: number;
  currency: string;
  /** Beside an order's or a contract's sheet, whose figures use the body font. */
  plain?: boolean;
}) {
  // Số tiền không bao giờ xuống dòng giữa chừng ("3.628.800 ₫" không tách "₫" sang dòng sau)
  // An amount of 0 is dimmed: down a column the eye stops at the amounts that are there
  const tone = amount === 0 ? "text-ink-tertiary" : "font-medium";
  return (
    <span className={cn(!plain && MONO, tone, "whitespace-nowrap tabular-nums")}>
      {formatMoney(amount, currency)}
    </span>
  );
}

/** Số tiền trong ô thông tin (`InfoRow`, `ProfileFact`): theo chữ của ô, không phông mã như ô bảng. */
export function MoneyFact({ amount, currency }: { amount: number; currency: string }) {
  return <span className="whitespace-nowrap">{formatMoney(amount, currency)}</span>;
}
