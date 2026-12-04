"use client";

import { PolarAngleAxis, RadialBar, RadialBarChart } from "recharts";

/** Vòng tiến độ của việc đang dở (đã xong / tổng thùng). Nạp qua next/dynamic. */
export default function ProgressRing({
  done,
  total,
  size = 132,
}: {
  done: number;
  total: number;
  size?: number;
}) {
  const value = total > 0 ? Math.min(100, (done / total) * 100) : 0;
  return (
    <RadialBarChart
      width={size}
      height={size}
      innerRadius="78%"
      outerRadius="100%"
      startAngle={90}
      endAngle={-270}
      data={[{ value }]}
      aria-hidden
    >
      <PolarAngleAxis type="number" domain={[0, 100]} tick={false} axisLine={false} />
      <RadialBar
        dataKey="value"
        cornerRadius={999}
        fill="var(--dot-info)"
        background={{ fill: "var(--bg-muted)" }}
        isAnimationActive={false}
      />
    </RadialBarChart>
  );
}
