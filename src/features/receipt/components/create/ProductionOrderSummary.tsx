"use client";

import { cn } from "cn";

import { PRODUCTION_DISPATCH_PERMISSIONS, RECEIPT_COUNT_LABELS } from "@/constants";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { useCan } from "@/lib/auth";
import { openCartonsOf, orderedCartonsOf } from "@/lib/references/production-orders";

import type { ProductionOrderRef } from "@/lib/references/production-order-ref-schemas";

const L = RECEIPT_COUNT_LABELS.create.summary;
const NUM = "text-right tabular-nums";
const TH = "text-ink-secondary px-2 py-1.5 font-medium";

/**
 * Tóm tắt Đơn sản xuất vừa chọn trong hộp Lập phiếu nhập — đơn vị sản xuất, ngày giao, từng SKU còn bao nhiêu thùng
 * để NV kho đối chiếu với hàng thực tế / phiếu giao trước khi lập (docs 03 §4.1 bước 1). Chỉ đọc.
 */
export function ProductionOrderSummary({ order }: { order: ProductionOrderRef }) {
  const canSeeProducer = useCan(PRODUCTION_DISPATCH_PERMISSIONS.read);
  const openUnits = order.lines.reduce(
    (sum, line) => sum + Math.max(0, line.cartons - line.receivedCartons) * line.unitsPerCarton,
    0,
  );
  const day = order.expectedCompletionDate ?? order.needByDate;
  const facts = [
    {
      label: L.producer,
      value: order.producerName ?? (canSeeProducer ? L.producerMissing : L.producerHidden),
    },
    {
      label: order.expectedCompletionDate ? L.expected : L.needBy,
      value: day ? formatDate(day) : null,
    },
    {
      label: L.remaining,
      value: L.remainingValue(
        openCartonsOf(order),
        orderedCartonsOf(order),
        formatNumber(openUnits),
      ),
    },
  ].filter((fact) => fact.value);

  return (
    <section
      aria-label={`${L.title} ${order.code}`}
      className="border-border-default bg-bg-subtle rounded-(--section-radius) border p-3"
    >
      <p className="text-ink-primary text-[0.8125rem] font-semibold">{L.title}</p>
      <dl className="mt-2 grid grid-cols-3 gap-3 text-[0.8125rem]">
        {facts.map((fact) => (
          <div key={fact.label} className="min-w-0">
            <dt className="text-ink-tertiary text-xs">{fact.label}</dt>
            <dd className="text-ink-primary break-words tabular-nums">{fact.value}</dd>
          </div>
        ))}
      </dl>
      <div className="border-border-default bg-bg-surface mt-3 overflow-x-auto rounded-[var(--r-sm)] border">
        <table className="w-full text-[0.8125rem]">
          <caption className="sr-only">{L.caption}</caption>
          <thead className="bg-bg-subtle">
            <tr>
              <th scope="col" className={cn(TH, "text-left")}>
                {L.sku}
              </th>
              <th scope="col" className={cn(TH, NUM)}>
                {L.ordered}
              </th>
              <th scope="col" className={cn(TH, NUM)}>
                {L.received}
              </th>
              <th scope="col" className={cn(TH, NUM)}>
                {L.open}
              </th>
              <th scope="col" className={cn(TH, NUM)}>
                {L.perCarton}
              </th>
              <th scope="col" className={cn(TH, NUM)}>
                {L.openUnits}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--table-line)">
            {order.lines.map((line) => {
              const open = Math.max(0, line.cartons - line.receivedCartons);
              return (
                <tr key={line.id} className={cn(open === 0 && "text-ink-tertiary")}>
                  <td className="px-2 py-1.5 font-[family-name:var(--font-mono)]">{line.sku}</td>
                  <td className={cn("px-2 py-1.5", NUM)}>{line.cartons}</td>
                  <td className={cn("px-2 py-1.5", NUM)}>{line.receivedCartons}</td>
                  <td className={cn("px-2 py-1.5 font-semibold", NUM)}>
                    {open === 0 ? L.done : open}
                  </td>
                  <td className={cn("px-2 py-1.5", NUM)}>{formatNumber(line.unitsPerCarton)}</td>
                  <td className={cn("px-2 py-1.5", NUM)}>
                    {formatNumber(open * line.unitsPerCarton)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* BR-02 (docs 03 §6): số thùng nhận luỹ kế của dòng ≤ số thùng đặt — bước kiểm đếm chặn phần vượt */}
      <p className="text-ink-tertiary mt-2 text-xs">{L.hint}</p>
    </section>
  );
}
