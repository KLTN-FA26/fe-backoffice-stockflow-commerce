"use client";

import { cn } from "cn";

import { RECEIPT_COUNT_LABELS } from "@/constants";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { openCartonsOf, orderedCartonsOf } from "@/lib/references/production-orders";
import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "@/components/shared/fact-classes";

import type { ProductionOrderRef } from "@/lib/references/production-order-ref-schemas";

const L = RECEIPT_COUNT_LABELS.create.summary;
const NUM = "text-right tabular-nums";
/** A finished line is dimmed as a whole, so the figure takes the row's colour. */
const NUM_TD =
  "px-2 py-1.5 text-right font-[family-name:var(--font-mono)] font-medium tabular-nums";
const TH = "text-ink-primary px-2 py-1.5 text-xs font-semibold";

/**
 * Tóm tắt Đơn sản xuất vừa chọn trong hộp Lập phiếu nhập — xưởng, ngày xong, từng SKU còn bao nhiêu thùng để NV kho
 * đối chiếu với hàng thực tế trước khi lập (docs 03 §4.1 bước 1). Còn nhận đã trừ thùng bàn giao chờ đếm. Chỉ đọc.
 */
export function ProductionOrderSummary({ order }: { order: ProductionOrderRef }) {
  const openUnits = order.lines.reduce(
    (sum, line) => sum + line.remainingCartons * line.unitsPerCarton,
    0,
  );
  const day = order.expectedCompletionDate ?? order.needByDate;
  const facts = [
    { label: L.workshop, value: order.workshopName },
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
            <dt className={FACT_LABEL_CLASS}>{fact.label}</dt>
            <dd className={FACT_VALUE_CLASS}>{fact.value}</dd>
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
                {L.awaiting}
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
              const open = line.remainingCartons;
              const full = line.receivedCartons >= line.cartons;
              return (
                <tr key={line.id} className={cn(open === 0 && "text-ink-tertiary")}>
                  <td className="px-2 py-1.5 font-mono font-medium">{line.sku}</td>
                  <td className={NUM_TD}>{line.cartons}</td>
                  <td className={NUM_TD}>{line.receivedCartons}</td>
                  <td className={NUM_TD}>{line.awaitingReceiptCartons}</td>
                  <td className={cn(NUM_TD, "font-semibold")}>
                    {full ? <span className="font-sans">{L.done}</span> : open}
                  </td>
                  <td className={NUM_TD}>{formatNumber(line.unitsPerCarton)}</td>
                  <td className={NUM_TD}>{formatNumber(open * line.unitsPerCarton)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
