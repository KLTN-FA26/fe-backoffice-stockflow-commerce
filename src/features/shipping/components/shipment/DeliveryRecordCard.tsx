import {
  DELIVERY_FAILURE_REASON_LABELS,
  DELIVERY_RECORD_LABELS as L,
  DELIVERY_RESULT_LABELS,
  OUTCOME_CURRENT_LABELS as CUR,
  OUTCOME_STATUS_LABELS,
} from "@/constants";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { DETAIL_CARD_CLASS } from "@/components/shared/DetailSection";
import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "@/components/shared/fact-classes";

import { InfoItem } from "../primitives";
import { DeliveryCartonTable } from "./DeliveryCartonTable";
import { DeliveryFileLinks } from "./DeliveryFileLinks";

import type { ReactNode } from "react";
import type { DeliveryRecord, Shipment } from "@/features/shipping/types";

const reasonLabel = (code: string) => DELIVERY_FAILURE_REASON_LABELS[code] ?? code;

function TextBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className={FACT_LABEL_CLASS}>{label}</p>
      <div className={`${FACT_VALUE_CLASS} mt-0.5 whitespace-pre-line`}>{children}</div>
    </div>
  );
}

/**
 * Khối "Kết quả giao" của lô (docs 09 §4.3, BR-50, GT-16; hợp đồng P5): ai ghi (tài xế / "Nhập thay" + lý do), lúc nào, ngày
 * giao, bảo lưu của khách, lý do giao thất bại + ghi chú, POD, ảnh giao thất bại; dưới là bảng từng thùng (BR-52). Chỉ nhân viên
 * xem — khách không thấy POD / ảnh (09 §2). P6: lô đã được Quản lý kho sửa → tiêu đề là kết quả hiện hành
 * (`deliveryRecord.current`: kết quả, số thùng, bảng từng thùng), kết quả tài xế ghi vẫn nêu bên cạnh (bản ghi không đổi).
 */
export function DeliveryRecordCard({ data, record }: { data: Shipment; record: DeliveryRecord }) {
  const owner = { kind: "shipment", id: data.shipment.shipmentId } as const;
  const corrected = data.corrections.length > 0 && !!record.current;
  // Kết quả hiện hành (sau các lần sửa) làm tiêu đề; chưa sửa → chính bản ghi của tài xế
  const now = record.current ?? {
    status: data.shipment.status,
    cartons: record.cartons,
    receivedCartons: record.receivedCartons,
    refusedCartons: record.refusedCartons,
    missingCartons: record.missingCartons,
  };
  const hasCartons = now.cartons.length > 0;
  return (
    <div className="space-y-5">
      <section aria-labelledby="delivery-record-title" className={DETAIL_CARD_CLASS}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="delivery-record-title" className="text-ink-primary text-sm font-semibold">
            {L.title}
          </h2>
          <span className="border-border-default text-ink-secondary rounded-[var(--r-sm)] border px-1.5 text-xs">
            {record.enteredOnBehalf ? L.onBehalf : L.byDriver}
          </span>
          {corrected && (
            <span className="border-border-default text-ink-secondary rounded-[var(--r-sm)] border px-1.5 text-xs">
              {CUR.corrected}
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 lg:grid-cols-4">
          {corrected ? (
            <>
              <InfoItem
                label={CUR.current}
                value={OUTCOME_STATUS_LABELS[now.status] ?? now.status}
              />
              <InfoItem label={CUR.driverResult} value={DELIVERY_RESULT_LABELS[record.result]} />
            </>
          ) : (
            <InfoItem label={L.result} value={DELIVERY_RESULT_LABELS[record.result]} />
          )}
          <InfoItem label={L.recordedBy} value={record.recordedByName ?? "—"} />
          <InfoItem label={L.recordedAt} value={formatDateTime(record.recordedAt)} />
          {record.deliveredOn && (
            <InfoItem label={L.deliveredOn} value={formatDate(record.deliveredOn)} />
          )}
        </div>
        <div className="mt-3 space-y-3">
          {hasCartons && (
            <p className="text-ink-secondary text-[0.8125rem] tabular-nums">
              {L.tally(now.receivedCartons, now.refusedCartons, now.missingCartons)}
            </p>
          )}
          {record.enteredOnBehalf && record.onBehalfNote && (
            <TextBlock label={L.onBehalfNote}>{record.onBehalfNote}</TextBlock>
          )}
          {record.failureReason && (
            <TextBlock label={L.failureReason}>
              {reasonLabel(record.failureReason)}
              {record.failureNote ? ` — ${record.failureNote}` : ""}
            </TextBlock>
          )}
          {record.reservation && <TextBlock label={L.reservation}>{record.reservation}</TextBlock>}
          {record.podFiles.length > 0 && (
            <TextBlock label={L.podFiles}>
              <DeliveryFileLinks owner={owner} files={record.podFiles} />
            </TextBlock>
          )}
          {record.evidenceFiles.length > 0 && (
            <TextBlock label={L.evidenceFiles}>
              <DeliveryFileLinks owner={owner} files={record.evidenceFiles} />
            </TextBlock>
          )}
        </div>
      </section>
      {hasCartons && <DeliveryCartonTable shipmentId={owner.id} cartons={now.cartons} />}
    </div>
  );
}
