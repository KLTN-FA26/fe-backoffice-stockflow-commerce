"use client";

import { PRICING_REQUEST_DETAIL_LABELS as D } from "@/constants/labels-pricing-request";
import { formatNumber } from "@/lib/format";

import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { CELL, EMPTY_CELL, codeCell, textCell } from "@/components/shared/column-helpers";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PricingRequest, PricingRequestLine } from "../../types";

const num = (
  key: string,
  header: string,
  value: (line: PricingRequestLine) => number,
): ColumnDef<PricingRequestLine> => ({
  key,
  header,
  align: "right",
  cell: (line) => <span className={CELL.number}>{formatNumber(value(line))}</span>,
});

/**
 * Dòng hàng với số thùng từng đợt; cột xưởng in chỉ hiện với người đọc được phương án (`showProducer`) — Sale không thấy
 * xưởng (HOP-DONG-API §2.2).
 */
export function PricingRequestLines({
  request,
  showProducer,
}: {
  request: PricingRequest;
  showProducer: boolean;
}) {
  const producerOf = (line: PricingRequestLine) =>
    request.route?.lines.find((routed) => routed.lineId === line.id)?.producer?.name ?? EMPTY_CELL;
  const batches = Array.from({ length: request.batchCount }, (_, index) =>
    num(`batch-${index}`, D.col.batch(index + 1), (line) => line.batchCartons[index] ?? 0),
  );
  const columns: ColumnDef<PricingRequestLine>[] = [
    codeCell<PricingRequestLine>("sku", D.col.sku, (line) => line.sku),
    textCell<PricingRequestLine>(
      "product",
      D.col.product,
      (line) => line.productName ?? line.designName ?? EMPTY_CELL,
    ),
    num("unitsPerCarton", D.col.unitsPerCarton, (line) => line.unitsPerCarton),
    num("cartons", D.col.cartons, (line) => line.cartons),
    ...(request.batchCount > 1 ? batches : []),
    num("units", D.col.units, (line) => line.totalUnits),
    ...(showProducer ? [textCell<PricingRequestLine>("producer", D.col.producer, producerOf)] : []),
  ];
  return (
    // A table carries its own frame: the section has none around it (backoffice-erp-ui B14), as on the order page.
    <DetailSection title={`${D.linesTitle} (${request.lines.length})`} bare>
      <DataTable
        data={request.lines}
        columns={columns}
        rowKey={(line) => line.id}
        dense
        pageSize={50}
      />
    </DetailSection>
  );
}
