"use client";

import { RETURN_RECEIVING_LABELS } from "@/constants/labels-return-receiving";
import { formatNumber } from "@/lib/format/number";
import { Card } from "@/components/shared/Card";
import { Notice } from "@/components/shared/Notice";
import { CELL } from "@/components/shared/column-helpers";

import { progressPercent } from "../receiving";

import type { RmaReceiving } from "../receiving";
import type { ReturnProgress } from "../types";

const P = RETURN_RECEIVING_LABELS.progress;
const TH = "py-1 pr-3 font-semibold";
const NUM = `py-1.5 pr-3 text-right ${CELL.number}`;

function Bar({ row }: { row: ReturnProgress }) {
  const percent = progressPercent(row);
  return (
    <div
      role="progressbar"
      aria-label={P.bar(row.sku, percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="bg-bg-muted h-1.5 w-24 overflow-hidden rounded-full"
    >
      <div className="bg-accent h-full" style={{ width: `${percent}%` }} />
    </div>
  );
}

/**
 * Hàng được duyệt trả của yêu cầu, một dòng mỗi SKU (WF-05 BE-22, Q-11): đã duyệt · đã nhận trên phiếu trước (chính thức)
 * · trên phiếu này · còn nhận được — số của BE (`returnProgress`), cùng số BE dùng để chặn khi quét và ghi hàng lẻ. Phiếu
 * NHÁP: số trên phiếu là đang đếm, chưa chính thức; đủ số thì chỉ nói "đếm xong, còn phải xác nhận" — yêu cầu chưa sang
 * "Hàng đã về" trước khi phiếu được xác nhận.
 */
export function ReturnProgressCard({
  progress,
  draft,
  closed,
}: {
  progress: RmaReceiving;
  draft: boolean;
  /** Phiếu đã xác nhận — phiếu huỷ không "nhận" gì trên chính nó. */
  closed: boolean;
}) {
  return (
    <Card className="space-y-3">
      <div className="space-y-1">
        <h2 className="text-ink-primary text-sm font-semibold">{P.title}</h2>
        <p className="text-ink-tertiary text-xs">{P.description}</p>
      </div>
      {progress.rows.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{P.none}</p>
      ) : (
        <table className="w-full text-[0.8125rem]">
          <caption className="sr-only">{P.title}</caption>
          <thead className="text-ink-primary text-left text-xs">
            <tr>
              <th scope="col" className={TH}>
                {P.sku}
              </th>
              <th scope="col" className={`${TH} text-right`}>
                {P.approved}
              </th>
              <th scope="col" className={`${TH} text-right`}>
                {P.confirmed}
              </th>
              <th scope="col" className={`${TH} text-right`}>
                {closed ? P.currentClosed : P.currentDraft}
              </th>
              <th scope="col" className={`${TH} text-right`}>
                {P.remaining}
              </th>
              <th scope="col" className={TH}>
                <span className="sr-only">%</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--table-line)]">
            {progress.rows.map((row) => (
              <tr key={row.sku}>
                <td className={`py-1.5 pr-3 ${CELL.sku}`}>{row.sku}</td>
                <td className={NUM}>{formatNumber(row.approvedQuantity)}</td>
                <td className={NUM}>{formatNumber(row.confirmedReceivedQuantity)}</td>
                <td className={NUM}>{formatNumber(row.currentReceiptQuantity)}</td>
                <td className={NUM}>{formatNumber(row.remainingQuantity)}</td>
                <td className="py-1.5">
                  <Bar row={row} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {progress.countedAwaitingConfirmation ? (
        <Notice tone="info">{P.countedAwaitingConfirmation}</Notice>
      ) : (
        // Chỉ số trên các phiếu đã xác nhận — phần nằm trên một phiếu nháp khác chưa phải hàng đã nhận
        progress.received && <Notice tone="positive">{P.complete}</Notice>
      )}
      {draft && progress.current > 0 && !progress.countedAwaitingConfirmation && (
        <p className="text-ink-tertiary text-xs">{P.draftNote}</p>
      )}
    </Card>
  );
}
