"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { PAYMENT_RECEIPT_PERMISSIONS } from "@/constants/payment";

import { useCan } from "@/lib/auth/components/Can";
import { formatDate } from "@/lib/format/date";
import { formatMillions, formatMoney } from "@/lib/format/money";

import { receiptsOfDayHref } from "../../finance-selectors";

import type { FinanceOverview } from "../../types";

const L = FINANCE_REPORT_LABELS.receivedByDay;
const TICK = { fill: "var(--ink-tertiary)", fontSize: 11 };

type Day = FinanceOverview["receivedByDay"][number];

/** dd/MM từ yyyy-MM-dd không qua Date (không lệch múi giờ). */
const dayLabel = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/**
 * "Đã thu theo ngày": mỗi cột một ngày của kỳ (kể cả ngày 0 đồng), bấm cột → phiếu thu của ngày đó (ai mở được trang phiếu
 * thu). Đơn vị (triệu đồng) ghi MỘT lần ở tiêu đề khối, trục không kèm đơn vị. Danh sách ngày có tiền cho trình đọc màn hình
 * và bàn phím, vì cột chỉ bấm được bằng chuột: ẩn, và hiện ra khi con trỏ bàn phím đi vào nó. Nạp qua next/dynamic.
 */
export default function ReceivedByDayChart({ days }: { days: readonly Day[] }) {
  const router = useRouter();
  const canOpen = useCan(PAYMENT_RECEIPT_PERMISSIONS.viewPage);
  const data = days.map((day) => ({ ...day, label: dayLabel(day.date) }));
  return (
    <div>
      <div className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
            <CartesianGrid
              stroke="var(--border-default)"
              strokeDasharray="3 3"
              opacity={0.6}
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={TICK}
              axisLine={{ stroke: "var(--border-default)" }}
              tickLine={false}
              minTickGap={16}
            />
            <YAxis
              domain={[0, "auto"]}
              tick={TICK}
              axisLine={false}
              tickLine={false}
              width={44}
              tickFormatter={(value: number) => formatMillions(value)}
            />
            <Tooltip
              cursor={{ fill: "var(--bg-muted)", opacity: 0.5 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const day = payload[0].payload as Day;
                return (
                  <div className="bg-bg-surface border-border-default rounded-[var(--r-sm)] border px-3 py-2 text-xs shadow-md">
                    <p className="text-ink-primary font-medium">{formatDate(day.date)}</p>
                    <p className="text-ink-secondary mt-0.5 font-mono tabular-nums">
                      {formatMoney(day.amount, "VND")}
                    </p>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="amount"
              fill="var(--dot-positive)"
              radius={[4, 4, 0, 0]}
              maxBarSize={28}
              {...(canOpen && {
                cursor: "pointer",
                onClick: (bar: unknown) => {
                  const date = (bar as { payload?: Day }).payload?.date;
                  if (date) router.push(receiptsOfDayHref(date));
                },
              })}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="sr-only text-xs focus-within:not-sr-only focus-within:flex focus-within:flex-wrap focus-within:gap-x-4 focus-within:gap-y-1">
        {days
          .filter((day) => day.amount > 0)
          .map((day) => {
            const text = L.barLabel(formatDate(day.date), formatMoney(day.amount, "VND"));
            return (
              <li key={day.date}>
                {canOpen ? (
                  <Link href={receiptsOfDayHref(day.date)} className="text-accent-text">
                    {text}
                  </Link>
                ) : (
                  text
                )}
              </li>
            );
          })}
      </ul>
    </div>
  );
}
