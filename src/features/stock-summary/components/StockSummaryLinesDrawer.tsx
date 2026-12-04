"use client";

import { useState } from "react";
import { ScrollText } from "lucide-react";

import { ADMIN_ROUTES, ORDER_PERMISSIONS, PAGE_SIZE } from "@/constants";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { SlideOverPanel } from "@/components/shared/SlideOverPanel";

import { STOCK_SUMMARY_LABELS } from "../labels";
import { useStockSummaryLines } from "../queries";
import { movementTypeText, warehouseLabel } from "../selectors";

import { STOCK_SUMMARY_COPY } from "./copy";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { DateRange } from "@/lib/date-range";
import type { StockSummaryLine, StockSummaryRow } from "../types";

const L = STOCK_SUMMARY_LABELS.lines;

const LINE_COLUMNS: ColumnDef<StockSummaryLine>[] = [
  {
    key: "occurredAt",
    header: L.occurredAt,
    cell: (line) => (
      <span className="whitespace-nowrap tabular-nums">{formatDateTime(line.occurredAt)}</span>
    ),
  },
  {
    key: "column",
    header: L.column,
    cell: (line) =>
      line.column === "UNKNOWN" ? L.unknownColumn : STOCK_SUMMARY_LABELS.lineColumns[line.column],
  },
  {
    key: "units",
    header: L.units,
    align: "right",
    cell: (line) => <span className="tabular-nums">{formatNumber(line.units)}</span>,
  },
  {
    key: "lpn",
    header: L.lpn,
    cell: (line) => <span className="font-mono text-xs">{line.lpn ?? "—"}</span>,
  },
  {
    key: "route",
    header: L.route,
    cell: (line) => (
      <span className="font-mono text-xs whitespace-nowrap">
        {line.fromLocation ?? "—"} → {line.toLocation ?? "—"}
      </span>
    ),
  },
  {
    key: "order",
    header: L.order,
    cell: (line) =>
      line.orderId && line.orderNumber ? (
        // Link chỉ khi người xem mở được trang đơn (UI-only — BE kiểm lại quyền ở trang đơn)
        <PermittedLink
          permission={ORDER_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.orders.detail(line.orderId)}
          className="text-accent-text font-mono text-xs hover:underline"
          plainClassName="font-mono text-xs"
        >
          {line.orderNumber}
        </PermittedLink>
      ) : (
        <span className="text-ink-tertiary text-xs">{movementTypeText(line.movementType)}</span>
      ),
  },
];

/**
 * Ngăn chi tiết một dòng báo cáo (§C-R R-1): các dòng sổ kho × SKU trong kỳ đã được tính vào từng cột, cũ nhất trước.
 * Chỉ gọi BE khi ngăn đang mở; BE kiểm lại quyền `reporting-stock-summary:READ` và phạm vi kho.
 */
export function StockSummaryLinesDrawer({
  row,
  range,
  onClose,
}: {
  row: StockSummaryRow | null;
  range: DateRange;
  onClose: () => void;
}) {
  const [page, setPage] = useState(0);
  const [size, setSize] = useState<number>(PAGE_SIZE.md);
  const open = !!row?.warehouseId;
  const query = useStockSummaryLines(
    {
      warehouseId: row?.warehouseId ?? "",
      sku: row?.sku ?? "",
      from: range.from,
      to: range.to,
      page,
      size,
    },
    { enabled: open },
  );
  return (
    <SlideOverPanel
      open={open}
      onClose={() => {
        setPage(0);
        onClose();
      }}
      size="xl"
      title={L.title(row?.sku ?? "")}
      subtitle={
        row ? L.subtitle(warehouseLabel(row), formatDate(range.from), formatDate(range.to)) : null
      }
    >
      <ServerTableBody
        query={query}
        canRead={open}
        columns={LINE_COLUMNS}
        rowKey={(line) => line.movementId}
        noun={L.noun}
        errorCopy={STOCK_SUMMARY_COPY}
        hasFilters={false}
        onClearFilters={() => setPage(0)}
        empty={{
          icon: <ScrollText className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        pageSize={size}
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setSize(next);
          setPage(0);
        }}
      />
    </SlideOverPanel>
  );
}
