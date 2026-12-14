import {
  CARTON_OUTCOME_LABELS,
  CARTON_REFUSAL_REASON_LABELS,
  DELIVERY_RECORD_LABELS,
} from "@/constants";
import { CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";

import { DeliveryFileLinks } from "./DeliveryFileLinks";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { DeliveryRecordCarton } from "@/features/shipping/types";

const C = DELIVERY_RECORD_LABELS.cartons;
const dash = (value: string | null | undefined) => value || "—";

function columns(shipmentId: string): ColumnDef<DeliveryRecordCarton>[] {
  return [
    {
      key: "label",
      header: C.label,
      cell: (c) => <span className={CELL.number}>{c.labelCode}</span>,
    },
    { key: "lpn", header: C.lpn, cell: (c) => <span className={CELL.number}>{dash(c.lpn)}</span> },
    {
      key: "product",
      header: C.product,
      cell: (c) => (
        <span className="flex min-w-0 flex-col">
          <span className={CELL.number}>{dash(c.sku)}</span>
          {c.productName && (
            <span className="text-ink-secondary truncate text-xs">{c.productName}</span>
          )}
        </span>
      ),
    },
    { key: "outcome", header: C.outcome, cell: (c) => CARTON_OUTCOME_LABELS[c.outcome] },
    {
      key: "refusal",
      header: C.refusalReason,
      cell: (c) =>
        c.refusalReason ? (CARTON_REFUSAL_REASON_LABELS[c.refusalReason] ?? c.refusalReason) : "—",
    },
    { key: "note", header: C.note, cell: (c) => dash(c.note) },
    {
      key: "photos",
      header: C.photos,
      cell: (c) =>
        c.photos.length === 0 ? (
          "—"
        ) : (
          <DeliveryFileLinks
            owner={{ kind: "shipment", id: shipmentId }}
            files={c.photos}
            compact
          />
        ),
    },
  ];
}

/** Bảng từng thùng của kết quả giao (BR-52): mã thùng, LPN, SKU / sản phẩm, kết quả, lý do từ chối, ghi chú, ảnh. */
export function DeliveryCartonTable({
  shipmentId,
  cartons,
}: {
  shipmentId: string;
  cartons: readonly DeliveryRecordCarton[];
}) {
  return (
    <DetailSection bare title={`${C.title} (${cartons.length})`}>
      <DataTable
        columns={columns(shipmentId)}
        data={[...cartons]}
        rowKey={(c) => c.packageId}
        caption={C.title}
      />
    </DetailSection>
  );
}
