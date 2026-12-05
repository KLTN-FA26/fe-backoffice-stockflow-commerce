"use client";

import { UI_LABELS } from "@/constants";
import { Button } from "@/components/ui/button";

import type { LegendRow } from "../../lib/box-colors";

const O = UI_LABELS.loadPlan.editor.orders;

/**
 * Khung "Đơn hàng trên xe" ở cuối cột phải: kiện của xe đang chỉnh gom theo đơn (số đơn, tổng số kiện, "→ Khay" của đơn),
 * mỗi dòng thùng "n × thùng D×R×C cm · tên hàng" kèm ô màu 3D. Đầu khung có "Dồn khít" và "Đưa hết ra khay".
 */
export function CompactOrderLegend({
  rows,
  onAllToTray,
  onCompact,
  onOrderToTray,
}: {
  rows: readonly LegendRow[];
  onAllToTray: () => void;
  onCompact: () => void;
  onOrderToTray: (order: string) => void;
}) {
  const orders = [...new Set(rows.map((row) => row.order))];
  return (
    <section aria-label={O.title} className="border-border-default space-y-2 rounded border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-ink-primary text-sm font-medium">{O.title}</h3>
        <div className="flex gap-1">
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={onCompact}
            disabled={rows.length === 0}
          >
            {O.compact}
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={onAllToTray}
            disabled={rows.length === 0}
          >
            {O.allToTray}
          </Button>
        </div>
      </div>
      {rows.length === 0 && <p className="text-ink-tertiary text-xs">{O.empty}</p>}
      <ul className="space-y-3">
        {orders.map((order) => {
          const lines = rows.filter((row) => row.order === order);
          const total = lines.reduce((sum, row) => sum + row.packages, 0);
          return (
            <li key={order || "none"} className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-primary truncate font-mono text-xs">
                  {order || O.noOrder}
                </span>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-ink-primary text-xs tabular-nums">{O.cartons(total)}</span>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => onOrderToTray(order)}
                  >
                    {O.orderToTray}
                  </Button>
                </div>
              </div>
              <ul className="space-y-1">
                {lines.map((row) => (
                  <li key={row.key} className="flex min-w-0 items-start gap-2">
                    <span
                      aria-hidden
                      className="border-border-default mt-0.5 size-3 shrink-0 rounded-sm border"
                      style={{ backgroundColor: row.color }}
                    />
                    <p className="text-ink-tertiary min-w-0 flex-1 text-xs break-words">
                      {O.line(row.packages, row.cartonCm, row.partName)}
                    </p>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
