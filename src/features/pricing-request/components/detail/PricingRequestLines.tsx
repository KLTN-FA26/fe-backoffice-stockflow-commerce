"use client";

import { PLATE_WORK_LABELS } from "@/constants/labels-plate-work";
import { PRICING_REQUEST_DETAIL_LABELS as D } from "@/constants/labels-pricing-request";
import { formatNumber } from "@/lib/format";

import { PlateWork } from "@/components/backoffice/PlateWork";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { CELL, EMPTY_CELL, textCell } from "@/components/shared/column-helpers";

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

/** Dòng hàng với số thùng từng đợt và phần việc khuôn (HOP-DONG-API §2.2: không có xưởng, không có giá vốn). */
export function PricingRequestLines({ request }: { request: PricingRequest }) {
  const batches = Array.from({ length: request.batchCount }, (_, index) =>
    num(`batch-${index}`, D.col.batch(index + 1), (line) => line.batchCartons[index] ?? 0),
  );
  const columns: ColumnDef<PricingRequestLine>[] = [
    {
      key: "sku",
      header: D.col.sku,
      cell: (line) => <span className={CELL.sku}>{line.sku}</span>,
    },
    textCell<PricingRequestLine>(
      "product",
      D.col.product,
      (line) => line.productName ?? line.designName ?? EMPTY_CELL,
    ),
    num("unitsPerCarton", D.col.unitsPerCarton, (line) => line.unitsPerCarton),
    num("cartons", D.col.cartons, (line) => line.cartons),
    ...(request.batchCount > 1 ? batches : []),
    num("units", D.col.units, (line) => line.totalUnits),
    // The first place Sales read the plate work: what is to be made, before any fee is on a quote.
    ...(request.lines.some((line) => line.plates)
      ? [
          {
            key: "plates",
            header: PLATE_WORK_LABELS.title,
            className: "min-w-56 whitespace-normal",
            cell: (line: PricingRequestLine) =>
              line.plates ? <PlateWork work={line.plates} withAmount /> : EMPTY_CELL,
          },
        ]
      : []),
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
