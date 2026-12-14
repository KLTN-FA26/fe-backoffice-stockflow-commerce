import {
  DELIVERY_FAILURE_REASON_LABELS,
  OUTCOME_CORRECTION_HISTORY_LABELS as H,
  OUTCOME_STATUS_LABELS,
} from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { DETAIL_CARD_CLASS } from "@/components/shared/DetailSection";

import { DeliveryFileLinks } from "./DeliveryFileLinks";

import type { OutcomeCorrection } from "@/features/shipping/types";

const statusLabel = (code: string) => OUTCOME_STATUS_LABELS[code] ?? code;

/**
 * Lịch sử Quản lý kho sửa kết quả giao (hợp đồng P6 `ShipmentResponse.corrections[]`, mới nhất trước; docs 09 §4.3 bước 10):
 * trước → sau, số thùng nhận trước → sau, có sửa từng thùng không, lý do, người sửa, lúc nào, file chứng cứ. Đặt cạnh bản ghi
 * giao của tài xế (bản ghi đó không đổi). Chưa sửa lần nào → không vẽ. Chỉ nhân viên xem (`fulfillment-shipments:READ`).
 */
export function OutcomeCorrectionHistory({
  shipmentId,
  corrections,
}: {
  shipmentId: string;
  corrections: readonly OutcomeCorrection[];
}) {
  if (corrections.length === 0) return null;
  return (
    <section aria-labelledby="outcome-corrections-title" className={DETAIL_CARD_CLASS}>
      <h2 id="outcome-corrections-title" className="text-ink-primary mb-3 text-sm font-semibold">
        {H.title} ({corrections.length})
      </h2>
      <ol aria-label={H.title} className="divide-y divide-(--table-line) text-[0.8125rem]">
        {corrections.map((c) => (
          <li key={c.correctionId} className="space-y-1 py-2.5 first:pt-0 last:pb-0">
            <p className="text-ink-primary flex flex-wrap items-baseline gap-x-3 font-medium">
              <span>{H.change(statusLabel(c.fromStatus), statusLabel(c.toStatus))}</span>
              <span className="text-ink-secondary font-normal tabular-nums">
                {H.received(c.receivedBefore, c.receivedAfter)}
              </span>
              {c.cartonOutcomesChanged && (
                <span className="border-border-default text-ink-secondary rounded-[var(--r-sm)] border px-1.5 text-xs font-normal">
                  {H.cartonsChanged}
                </span>
              )}
            </p>
            <p className="text-ink-secondary whitespace-pre-line">
              {H.why}: {c.reason}
            </p>
            {c.failureReason && (
              <p className="text-ink-secondary">
                {H.failureReason}:{" "}
                {DELIVERY_FAILURE_REASON_LABELS[c.failureReason] ?? c.failureReason}
              </p>
            )}
            <p className="text-ink-tertiary text-xs tabular-nums">
              {formatDateTime(c.correctedAt)}
              {c.correctedByName ? ` · ${H.by(c.correctedByName)}` : ""}
            </p>
            {c.files.length === 0 ? (
              <p className="text-ink-tertiary text-xs">{H.noFiles}</p>
            ) : (
              <DeliveryFileLinks owner={{ kind: "shipment", id: shipmentId }} files={c.files} />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
