"use client";

import { RETURN_LABELS } from "@/constants/labels-return";
import { formatNumber } from "@/lib/format/number";
import { Card } from "@/components/shared/Card";
import { CELL } from "@/components/shared/column-helpers";

import { discrepancyKindLabel, refundKnown } from "../selectors";

import { EMPTY, Money } from "./primitives";

import type { ReturnRequest } from "../types";

const D = RETURN_LABELS.detail;
const NUM_TD = `py-1.5 pr-3 text-right ${CELL.number}`;
const qty = (value: number | null | undefined) => (value == null ? EMPTY : formatNumber(value));

/** Từng dòng: yêu cầu → duyệt → đã về → hoàn (BE `ReturnRequestResponse.Line`). */
export function ReturnLinesCard({ ret }: { ret: ReturnRequest }) {
  const refund = refundKnown(ret);
  return (
    <Card className="space-y-3">
      <h2 className="text-ink-primary text-sm font-semibold">{D.lines}</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-[0.8125rem]">
          <caption className="sr-only">{D.lines}</caption>
          <thead className="text-ink-primary text-left text-xs">
            <tr>
              <th scope="col" className="py-1 pr-3 font-semibold">
                {D.sku}
              </th>
              <th scope="col" className="py-1 pr-3 text-right font-semibold">
                {D.unitPrice}
              </th>
              <th scope="col" className="py-1 pr-3 text-right font-semibold">
                {D.requested}
              </th>
              <th scope="col" className="py-1 pr-3 text-right font-semibold">
                {D.approved}
              </th>
              <th scope="col" className="py-1 pr-3 text-right font-semibold">
                {D.received}
              </th>
              <th scope="col" className="py-1 pr-3 text-right font-semibold">
                {D.refunded}
              </th>
              <th scope="col" className="py-1 text-right font-semibold">
                {D.refundAmount}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--table-line)]">
            {ret.lines.map((line) => (
              <tr key={line.id}>
                <td className="py-1.5 pr-3">
                  <span className={CELL.sku}>{line.sku}</span>
                  {line.customPrinted && (
                    <span className="text-ink-tertiary ml-2 text-xs">{D.printed}</span>
                  )}
                </td>
                <td className={NUM_TD}>
                  <Money amount={line.unitPrice} currency={ret.currency} />
                </td>
                <td className={NUM_TD}>{qty(line.requestedQuantity)}</td>
                <td className={NUM_TD}>{qty(line.approvedQuantity)}</td>
                <td className={NUM_TD}>{qty(line.receivedQuantity)}</td>
                <td className={NUM_TD}>{qty(line.refundQuantity || null)}</td>
                <td className={`py-1.5 text-right ${CELL.number}`}>
                  <Money amount={refund ? line.refundAmount : null} currency={ret.currency} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(ret.discrepancies ?? []).length > 0 && (
        <p className="text-ink-secondary text-xs">
          {D.discrepancies}:{" "}
          {(ret.discrepancies ?? [])
            .map(
              (d) => `${discrepancyKindLabel(d.kind)} ${d.sku ?? ""} × ${formatNumber(d.quantity)}`,
            )
            .join(" · ")}
        </p>
      )}
    </Card>
  );
}
