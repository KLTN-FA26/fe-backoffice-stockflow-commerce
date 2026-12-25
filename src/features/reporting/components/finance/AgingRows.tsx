import Link from "next/link";

import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";

import { formatMoney } from "@/lib/format/money";

import { CELL } from "@/components/shared/column-helpers";

import type { AgingRow } from "../../finance-selectors";

const L = FINANCE_REPORT_LABELS.aging;
const ROW =
  "grid grid-cols-[7.5rem_minmax(0,1fr)_9.5rem] items-center gap-3 rounded-[var(--r-sm)] px-1.5 py-1.5";
const BAR_TONE: Record<AgingRow["key"], string> = {
  notYetDue: "bg-dot-info",
  overdue1To30: "bg-dot-warning",
  overdue31To60: "bg-dot-warning",
  overdue61To90: "bg-dot-danger",
  overdueOver90: "bg-dot-danger",
  signingOverdue: "bg-dot-danger",
};

/**
 * Năm nhóm tuổi nợ, mỗi dòng bấm được sang các đợt của nhóm đó (`hrefFor`): Trong hạn · 1–30 · 31–60 · 61–90 · trên 90 ngày.
 * Số đầy đủ canh phải (danh sách luôn hiện số đầy đủ); thanh dài theo nhóm lớn nhất. `hrefFor` trả null thì dòng là chữ
 * thường: người xem không mở được danh sách đứng sau nó.
 */
export function AgingRows({
  rows,
  hrefFor,
}: {
  rows: readonly AgingRow[];
  hrefFor: (row: AgingRow) => string | null;
}) {
  return (
    <ul className="grid gap-1 text-[0.8125rem]">
      {rows.map((row) => {
        const href = hrefFor(row);
        const cells = (
          <>
            <span className={href ? "text-accent-text" : "text-ink-primary"}>
              {L.buckets[row.key]}
            </span>
            <span className="bg-bg-muted block h-2.5 overflow-hidden rounded-full" aria-hidden>
              <span
                className={`${BAR_TONE[row.key]} block h-full`}
                style={{ width: `${row.percent}%` }}
              />
            </span>
            <span className={`text-right ${CELL.number}`}>{formatMoney(row.amount, "VND")}</span>
          </>
        );
        return (
          <li key={row.key}>
            {href ? (
              <Link
                href={href}
                className={`${ROW} hover:bg-bg-subtle focus-visible:bg-bg-subtle focus-visible:ring-ring outline-none focus-visible:ring-2 focus-visible:ring-inset`}
              >
                {cells}
              </Link>
            ) : (
              <div className={ROW}>{cells}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
