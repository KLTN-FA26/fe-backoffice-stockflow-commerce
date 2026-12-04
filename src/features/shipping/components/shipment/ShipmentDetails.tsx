import { PACK_SHIPMENT_STATUS_DISPLAY, UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { CollapsibleRow } from "@/components/shared/MoreToggle";
import { StatusDot } from "@/components/shared/StatusDot";

import { FailureReasonCorrections } from "./FailureReasonCorrections";
import { OutcomeCorrectionHistory } from "./OutcomeCorrectionHistory";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { Shipment } from "@/features/shipping/types";

const L = UI_LABELS.shipping.shipment;

type Parcel = Shipment["packages"][number];

/**
 * Cột bảng kiện: mã kiện + cân nặng. Không có cột "Trạng thái kiện" — kiện trong lô luôn cùng một trạng thái ("Đã kiểm") dù
 * lô đã giao hay chưa, trạng thái của lô đã nằm ở đầu trang.
 */
const PARCEL_COLUMNS: ColumnDef<Parcel>[] = [
  {
    key: "labelCode",
    header: L.parcelCode,
    cell: (parcel) => <span className={CELL.number}>{parcel.labelCode}</span>,
  },
  {
    key: "weight",
    header: UI_LABELS.shipping.load.parcelWeight,
    align: "right",
    cell: (parcel) => (
      <span className={CELL.number}>
        {parcel.weightKg == null ? "—" : formatNumber(parcel.weightKg)}
      </span>
    ),
  },
];

/**
 * Kiện trong lô hiện thẳng (bảng đặt thẳng, không viền ngoài — backoffice-erp-ui mục 14), lịch sử các bước là một dòng
 * thu gọn "Lịch sử (n) ▸" dưới bảng, đóng mặc định (mục 15; ai ghi nhận, lúc nào — docs 09 BR-02; dòng cũ do webhook ghi
 * không có người ghi).
 */
export function ShipmentDetails({ data }: { data: Shipment }) {
  return (
    <div className="space-y-5">
      <DetailSection bare title={`${L.packages} (${data.packages.length})`}>
        <DataTable
          columns={PARCEL_COLUMNS}
          data={data.packages}
          rowKey={(parcel) => parcel.packageId}
          caption={L.packages}
        />
      </DetailSection>
      <CollapsibleRow title={L.historyRow(data.timeline.length)}>
        {data.timeline.length === 0 ? (
          <p className="text-ink-tertiary text-[0.8125rem]">{L.timelineEmpty}</p>
        ) : (
          <ol className="space-y-2 text-[0.8125rem]">
            {data.timeline.map((step, index) => (
              <li
                key={`${step.status}-${step.occurredAt}-${index}`}
                className="flex flex-wrap items-baseline gap-x-3"
              >
                <StatusDot domain="shipment" status={PACK_SHIPMENT_STATUS_DISPLAY[step.status]} />
                <span className="text-ink-secondary tabular-nums">
                  {formatDateTime(step.occurredAt)}
                </span>
                {step.recordedByName && (
                  <span className="text-ink-secondary">
                    {L.timelineWho}: {step.recordedByName}
                  </span>
                )}
                {step.note && <span className="text-ink-tertiary">— {step.note}</span>}
              </li>
            ))}
          </ol>
        )}
      </CollapsibleRow>
      <FailureReasonCorrections corrections={data.reasonCorrections} />
      <OutcomeCorrectionHistory shipmentId={data.shipment.shipmentId} />
    </div>
  );
}
