"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { USAGE_LABELS } from "@/constants/labels-assistant-admin";

import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

export interface UsageDay {
  day: string;
  uses: number;
}

const TICK = { fill: "var(--ink-tertiary)", fontSize: 11 };

/** dd/MM từ yyyy-MM-dd, không qua Date (không lệch múi giờ). */
function shortDay(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

/**
 * Lượt dùng trợ lý mỗi ngày (skill dataviz: một chuỗi độ lớn theo thời gian → cột, một trục bắt đầu từ 0, không chú
 * giải vì chỉ một chuỗi — tiêu đề đã gọi tên). Màu cột `--accent` (Mode A, có bậc riêng cho dark mode); chữ ở màu ink.
 * Bảng số liệu đi kèm ở dưới. Nạp qua `next/dynamic`.
 */
export default function UsageChart({ days }: { days: readonly UsageDay[] }) {
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={[...days]} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
          <CartesianGrid
            stroke="var(--border-default)"
            strokeDasharray="3 3"
            opacity={0.6}
            vertical={false}
          />
          <XAxis
            dataKey="day"
            tickFormatter={shortDay}
            tick={TICK}
            axisLine={{ stroke: "var(--border-default)" }}
            tickLine={false}
            minTickGap={16}
          />
          <YAxis
            domain={[0, "auto"]}
            allowDecimals={false}
            tick={TICK}
            axisLine={false}
            tickLine={false}
            width={40}
            tickFormatter={(value: number) => formatNumber(value)}
          />
          <Tooltip
            cursor={{ fill: "var(--bg-muted)", opacity: 0.6 }}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as UsageDay | undefined;
              if (!active || !point) return null;
              return (
                <div className="bg-bg-surface border-border-default rounded-[var(--r-sm)] border px-3 py-2 text-xs shadow-md">
                  <p className="text-ink-primary font-medium">{formatDate(point.day)}</p>
                  <p className="text-ink-secondary mt-0.5 font-mono tabular-nums">
                    {USAGE_LABELS.uses}: {formatNumber(point.uses)}
                  </p>
                </div>
              );
            }}
          />
          <Bar
            dataKey="uses"
            name={USAGE_LABELS.uses}
            fill="var(--accent)"
            radius={[4, 4, 0, 0]}
            maxBarSize={20}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
