import Link from "next/link";

import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";

import { formatMoney } from "@/lib/format/money";

import type { AgingRow } from "../../finance-selectors";

const L = FINANCE_REPORT_LABELS.aging;
const BAR_TONE = [
  "bg-dot-info",
  "bg-dot-warning",
  "bg-dot-warning",
  "bg-dot-danger",
  "bg-dot-danger",
] as const;

/**
 * Năm nhóm tuổi nợ, mỗi dòng bấm được sang các đợt của nhóm đó (`hrefFor`): Trong hạn · 1–30 · 31–60 · 61–90 · trên 90 ngày.
 * Số đầy đủ canh phải (danh sách luôn hiện số đầy đủ); thanh dài theo nhóm lớn nhất.
 */
export function AgingRows({
  rows,
  hrefFor,
}: {
  rows: readonly AgingRow[];
  hrefFor: (row: AgingRow) => string;
}) {
  return (
    <ul className="grid gap-1 text-[0.8125rem]">
      {rows.map((row, index) => (
        <li key={row.key}>
          <Link
            href={hrefFor(row)}
            className="hover:bg-bg-subtle focus-visible:bg-bg-subtle grid grid-cols-[7.5rem_minmax(0,1fr)_9.5rem] items-center gap-3 rounded-[var(--r-sm)] px-1.5 py-1.5 outline-none"
          >
            <span className="text-ink-primary">{L.buckets[row.key]}</span>
            <span className="bg-bg-muted block h-2.5 overflow-hidden rounded-full" aria-hidden>
              <span
                className={`${BAR_TONE[index] ?? BAR_TONE[0]} block h-full`}
                style={{ width: `${row.percent}%` }}
              />
            </span>
            <span className="text-ink-primary text-right font-[family-name:var(--font-mono)] tabular-nums">
              {formatMoney(row.amount, "VND")}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
