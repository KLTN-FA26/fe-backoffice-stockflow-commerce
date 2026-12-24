import { cn } from "cn";

import { formatMoney } from "@/lib/format/money";
import { StatusTag } from "@/components/shared/StatusTag";

import { MARGIN_REPORT_LABELS as L } from "@/constants/labels-margin-report";
import { PRICE_ZONE_LABELS } from "@/constants/labels-quote-costing";
import { PRICE_ZONE_TONES } from "@/constants/quote-costing";
import { percentText, signedClass } from "../selectors";

import type { PriceZone } from "@/constants/quote-costing";

/** Số / mã: mono, tabular — cột số căn phải (data-table-mode-a). */
export const MONO =
  "font-[family-name:var(--font-mono)] text-[0.8125rem] tabular-nums whitespace-nowrap";

/** Số tiền đầy đủ ("-1.250.000 ₫"); âm thì màu `danger` — biên âm là số liệu, không phải lỗi. */
export function Money({
  amount,
  className,
}: {
  amount: number | null | undefined;
  className?: string;
}) {
  if (amount == null) return <span className={MONO}>{L.none}</span>;
  return (
    <span className={cn(MONO, "font-medium", signedClass(amount), className)}>
      {formatMoney(amount, "VND")}
    </span>
  );
}

/** % biên trên vốn ("12,5%" / "-3,25%"); vắng khi vốn bằng 0. */
export function Percent({ value }: { value: number | null | undefined }) {
  return <span className={cn(MONO, "font-medium", signedClass(value))}>{percentText(value)}</span>;
}

export function ZoneTag({ zone }: { zone: PriceZone }) {
  return <StatusTag tone={PRICE_ZONE_TONES[zone]}>{PRICE_ZONE_LABELS[zone]}</StatusTag>;
}
