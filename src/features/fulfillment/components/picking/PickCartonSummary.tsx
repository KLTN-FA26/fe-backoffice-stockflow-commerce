"use client";

import { PICK_LINE_LABELS, UI_LABELS } from "@/constants";
import { pickProgress } from "@/features/fulfillment/pick-line-selectors";

import { MONO } from "../primitives";

import type { FulfillmentTask, PickLine } from "@/features/fulfillment/types";

const L = PICK_LINE_LABELS;

/**
 * Tiến độ theo SKU của đơn, đếm bằng thùng (mỗi dòng lấy hàng là một thùng LPN lấy nguyên) thay cho số lượng đặt: mỗi
 * SKU một ô — mã, "đã lấy/tổng thùng", thanh tiến độ. Dòng tuỳ chỉnh không lấy từ kệ (BR-06 docs 07 §6) → ghi loại dòng.
 */
export function PickCartonSummary({
  task,
  lines,
}: {
  task: FulfillmentTask;
  lines: readonly PickLine[] | undefined;
}) {
  const skus = [...new Set((task.lines ?? []).map((line) => line.sku))];
  if (skus.length === 0) return null;
  const printSkus = new Set(task.lines?.filter((l) => l.printLine).map((l) => l.sku));
  return (
    <div className="space-y-2">
      <h3 className="text-ink-tertiary text-xs">{L.cartonSummary}</h3>
      <ul className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
        {skus.map((sku) => {
          const { picked, total } = pickProgress(lines?.filter((line) => line.sku === sku) ?? []);
          const print = printSkus.has(sku);
          return (
            <li key={sku} className="min-w-0 space-y-1.5">
              <div className="flex items-baseline justify-between gap-3 text-[0.8125rem]">
                <span className={`text-ink-primary truncate font-medium ${MONO}`}>{sku}</span>
                <span className="text-ink-secondary shrink-0 tabular-nums">
                  {print
                    ? UI_LABELS.fulfillment.orderLines.printLine
                    : lines
                      ? L.cartonsOfSku(picked, total)
                      : "—"}
                </span>
              </div>
              {!print && lines && total > 0 && (
                <span
                  role="progressbar"
                  aria-label={`${sku}: ${L.cartonsOfSku(picked, total)}`}
                  aria-valuemin={0}
                  aria-valuemax={total}
                  aria-valuenow={picked}
                  className="bg-bg-muted block h-1.5 overflow-hidden rounded-full"
                >
                  <span
                    className="bg-positive block h-full rounded-full"
                    style={{ width: `${(picked / total) * 100}%` }}
                  />
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
