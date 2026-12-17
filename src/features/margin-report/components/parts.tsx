import { cn } from "cn";

import { formatMoney } from "@/lib/format/money";
import { StatusTag } from "@/components/shared/StatusTag";

import { MARGIN_REPORT_LABELS as L } from "../labels";
import { MARGIN_ZONE_LABELS, MARGIN_ZONE_TONES } from "../pending-shared";
import { percentText, signedClass } from "../selectors";

import type { MarginZone } from "../pending-shared";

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
    <span className={cn(MONO, signedClass(amount), className)}>{formatMoney(amount, "VND")}</span>
  );
}

/** % biên trên vốn ("12,5%" / "-3,25%"); vắng khi vốn bằng 0. */
export function Percent({ value }: { value: number | null | undefined }) {
  return <span className={cn(MONO, signedClass(value))}>{percentText(value)}</span>;
}

export function ZoneTag({ zone }: { zone: MarginZone }) {
  return <StatusTag tone={MARGIN_ZONE_TONES[zone]}>{MARGIN_ZONE_LABELS[zone]}</StatusTag>;
}
