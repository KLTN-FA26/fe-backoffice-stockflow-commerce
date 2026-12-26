"use client";

import { ORDER_PERMISSIONS, QUOTE_PERMISSIONS } from "@/constants";
import { formatDate } from "@/lib/format/date";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { StatusTag } from "@/components/shared/StatusTag";
import { CELL } from "@/components/shared/column-helpers";

import { MARGIN_REPORT_LABELS } from "@/constants/labels-margin-report";
import { rowTarget, worstZone } from "../selectors";

import { Money, Percent, ZoneTag } from "./parts";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { MarginReportBasis } from "@/constants/quote-costing";
import type { MarginRow } from "../types";

const L = MARGIN_REPORT_LABELS;
const C = L.columns;
const LINK = `${CELL.code} hover:underline`;

/** Mã chứng từ → báo giá / đơn (link chỉ khi người xem mở được trang đó, UI-only — BE kiểm lại); dòng dưới là chứng từ kia. */
function CodeCell({ row, basis }: { row: MarginRow; basis: MarginReportBasis }) {
  const target = rowTarget(row, basis);
  const toOrder = basis === "ORDERS" && !!row.orderId;
  const secondary = toOrder ? row.quoteNumber : basis === "QUOTES" ? row.orderNumber : null;
  return (
    <span className="flex flex-col">
      {target ? (
        <PermittedLink
          permission={toOrder ? ORDER_PERMISSIONS.viewPage : QUOTE_PERMISSIONS.viewPage}
          href={target.href}
          className={LINK}
          plainClassName={CELL.sku}
          onClick={(event) => event.stopPropagation()}
        >
          {target.code}
        </PermittedLink>
      ) : (
        <span className={CELL.empty}>{L.none}</span>
      )}
      {secondary && <span className="text-ink-tertiary font-mono text-xs">{secondary}</span>}
    </span>
  );
}

function ZoneCell({ row }: { row: MarginRow }) {
  const zone = worstZone(row);
  return (
    <span className="flex flex-wrap gap-1">
      {zone && <ZoneTag zone={zone} />}
      {/* Giá được duyệt dưới vốn mà không mức nào dưới vốn (phí khuôn dưới chi phí khuôn) */}
      {row.belowCost && zone !== "BELOW_COST" && (
        <StatusTag tone="danger">{L.belowCostTag}</StatusTag>
      )}
    </span>
  );
}

/** Dòng khuôn công ty chịu: không có doanh thu / biên, chi phí khuôn nằm ở cột giá vốn. */
const isPlate = (row: MarginRow) => row.kind === "PLATE";

/** Cột của bảng (theo báo giá: ngày gửi; theo đơn: ngày chốt). */
export function marginColumns(basis: MarginReportBasis): ColumnDef<MarginRow>[] {
  return [
    {
      key: "code",
      header: basis === "QUOTES" ? C.quote : C.order,
      cell: (row) => <CodeCell row={row} basis={basis} />,
    },
    { key: "kind", header: C.kind, cell: (row) => L.kinds[row.kind] },
    {
      key: "rowAt",
      header: basis === "QUOTES" ? C.sentAt : C.convertedAt,
      cell: (row) => <span className={CELL.date}>{formatDate(row.rowAt)}</span>,
    },
    {
      key: "customer",
      header: C.customer,
      // Customer and Sale wrap (the cell default is one line): with real names the report fits 1160px at 1440 (dense)
      className: "min-w-32 whitespace-normal",
      cell: (row) => (
        <CustomerName id={row.customerId} name={row.customerName} className={CELL.name} />
      ),
    },
    {
      key: "sales",
      header: C.sales,
      className: "min-w-24 whitespace-normal",
      cell: (row) => row.salesName ?? L.none,
    },
    {
      key: "revenue",
      header: C.revenue,
      align: "right",
      cell: (row) => <Money amount={isPlate(row) ? null : row.totals.revenue} />,
    },
    {
      key: "cost",
      header: C.cost,
      align: "right",
      cell: (row) => (
        <Money amount={isPlate(row) ? row.plateCostBorneByCompany : row.totals.cost} />
      ),
    },
    {
      key: "margin",
      header: C.margin,
      align: "right",
      cell: (row) => <Money amount={isPlate(row) ? null : row.totals.marginAmount} />,
    },
    {
      key: "marginOnCost",
      header: C.marginOnCost,
      align: "right",
      cell: (row) => <Percent value={isPlate(row) ? null : row.totals.marginOnCostPercent} />,
    },
    {
      key: "zone",
      header: C.zone,
      className: "whitespace-normal",
      cell: (row) => <ZoneCell row={row} />,
    },
  ];
}
