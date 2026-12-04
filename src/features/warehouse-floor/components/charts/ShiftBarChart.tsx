"use client";

import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { WAREHOUSE_FLOOR_LABELS as L } from "@/constants/warehouse-floor";

import { formatNumber } from "@/lib/format/number";

export interface ShiftBar {
  key: string;
  label: string;
  value: number;
}

const TICK = { fill: "var(--ink-secondary)", fontSize: 12 };
const ROW_H = 26;

/** Thanh ngang số thùng theo loại việc trong ca của tôi (nhãn đọc trọn ở cột hẹp). Nạp qua next/dynamic. */
export default function ShiftBarChart({ bars }: { bars: readonly ShiftBar[] }) {
  return (
    <div className="w-full" style={{ height: bars.length * ROW_H + 8 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={[...bars]}
          layout="vertical"
          margin={{ top: 4, right: 36, bottom: 4, left: 0 }}
          barCategoryGap={6}
        >
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="label"
            tick={TICK}
            axisLine={false}
            tickLine={false}
            width={112}
            interval={0}
          />
          <Tooltip
            cursor={{ fill: "var(--bg-muted)", opacity: 0.6 }}
            content={({ active, payload }) => {
              const bar = payload?.[0]?.payload as ShiftBar | undefined;
              if (!active || !bar) return null;
              return (
                <div className="bg-bg-surface border-border-default rounded-[var(--r-sm)] border px-3 py-2 text-xs shadow-md">
                  <p className="text-ink-primary font-medium">{bar.label}</p>
                  <p className="text-ink-secondary mt-0.5 tabular-nums">
                    {formatNumber(bar.value)} {L.shiftUnit}
                  </p>
                </div>
              );
            }}
          />
          <Bar
            dataKey="value"
            fill="var(--dot-info)"
            radius={[0, 4, 4, 0]}
            background={{ fill: "var(--bg-muted)", radius: 4 }}
            isAnimationActive={false}
          >
            <LabelList
              dataKey="value"
              position="right"
              fill="var(--ink-primary)"
              fontSize={12}
              fontWeight={600}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
