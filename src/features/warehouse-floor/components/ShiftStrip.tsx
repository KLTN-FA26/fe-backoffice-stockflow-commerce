"use client";

import dynamic from "next/dynamic";

import { FLOOR_SHIFT_KEYS, WAREHOUSE_FLOOR_LABELS as L } from "@/constants/warehouse-floor";

import { formatNumber } from "@/lib/format/number";

import { shiftTotal } from "../selectors";

const ShiftBarChart = dynamic(() => import("./charts/ShiftBarChart"), {
  ssr: false,
  loading: () => <div className="h-52" />,
});

/** Ca của tôi hôm nay — tổng thùng + cột theo loại việc; chỉ của chính mình, không xếp hạng giữa nhân viên. */
export function ShiftStrip({ shift }: { shift?: Record<string, number> }) {
  if (!shift) return null;
  const bars = FLOOR_SHIFT_KEYS.map((key) => ({
    key,
    label: L.shift[key],
    value: shift[key] ?? 0,
  }));
  return (
    <section
      aria-label={L.groups.shift}
      className="bg-bg-surface border-border-default flex h-full flex-col gap-2 rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-[var(--card-shadow)]"
    >
      <h2 className="text-ink-secondary text-[0.8125rem] font-medium">{L.groups.shift}</h2>
      <p className="flex items-baseline gap-2">
        <span className="text-ink-primary font-display text-2xl font-semibold tracking-tight tabular-nums">
          {formatNumber(shiftTotal(shift))}
        </span>
        <span className="text-ink-secondary text-xs">{L.shiftTotal}</span>
      </p>
      {shiftTotal(shift) > 0 ? (
        // Chỉ vẽ loại việc đã có thùng — hàng 0 làm thẻ cao vô ích; bảng sr-only vẫn đủ mọi loại
        <ShiftBarChart bars={bars.filter((bar) => bar.value > 0)} />
      ) : (
        <p className="text-ink-secondary max-w-[42ch] text-sm">{L.shiftEmpty}</p>
      )}
      {/* Bảng số cho trình đọc màn hình — biểu đồ chỉ là hình */}
      <table className="sr-only">
        <caption>{L.shiftChart}</caption>
        <tbody>
          {bars.map((bar) => (
            <tr key={bar.key}>
              <th scope="row">{bar.label}</th>
              <td>{bar.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
