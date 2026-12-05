"use client";

import Link from "next/link";
import { parseAsStringLiteral, useQueryState } from "nuqs";

import { ADMIN_ROUTES, ORDER_PERMISSIONS, RELEASABLE_BATCH_LABELS as L } from "@/constants";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { formatNumber } from "@/lib/format";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { CELL, EmptyCell, StackText } from "@/components/shared/column-helpers";
import { useRowHighlight } from "@/hooks/use-row-highlight";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { StatusDot } from "@/components/shared/StatusDot";

import { formatWindowRange } from "../../delivery-window-rules";
import { useReleasableBatches } from "../../queries";
import { OrderLoadError } from "../OrderLoadError";
import { OrderPermissionGate } from "../OrderPermissionGate";
import { OrderTableSkeleton } from "../OrderSkeletons";

import type { ReleasableBatch } from "../../releasable-batch-api";
import type { ColumnDef } from "@/components/shared/DataTable";

/** Trên URL chỉ có lọc "Chờ xuất"; bỏ trống = Tất cả (gửi BE `status=ALL`, thêm các đợt đã xuất kho). */
const STATUS_FILTERS = ["RELEASABLE"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];
const STATUS_OPTIONS = STATUS_FILTERS.map((value) => ({
  value,
  label: L.stateLabels[value],
}));

/**
 * BE `ReleasableBatchResponse.kind` (audit D1): REDELIVERY names the batch that failed, REDELIVERY_WITH_NEXT_BATCH the
 * next batch the returned goods ride with — both by `batchSeq`.
 */
function batchText(row: ReleasableBatch): string {
  const seq = row.batchSeq == null ? "" : ` · ${L.batch} ${row.batchSeq}`;
  if (row.kind === "REDELIVERY") return `${F.redelivery}${seq}`;
  if (row.kind === "REDELIVERY_WITH_NEXT_BATCH") return `${F.redeliveryWithBatch}${seq}`;
  return row.kind === "ORDER" || row.batchSeq == null ? L.wholeOrder : `${L.batch} ${row.batchSeq}`;
}

const ROUTE_SEGMENT = ADMIN_ROUTES.orders.releasableBatches.split("/").at(-1);

const COLUMNS: ColumnDef<ReleasableBatch>[] = [
  {
    key: "order",
    header: L.order,
    className: "min-w-48",
    cell: (row) => (
      <StackText
        main={
          <Link
            href={ADMIN_ROUTES.orders.detail(row.orderId)}
            className={`${CELL.code} hover:underline`}
          >
            {row.orderNumber ?? L.order}
          </Link>
        }
        sub={row.customerName ?? row.customerCode}
      />
    ),
  },
  {
    key: "batch",
    header: L.batch,
    cell: (row) => <span className={CELL.text}>{batchText(row)}</span>,
  },
  {
    key: "window",
    header: L.window,
    cell: (row) =>
      row.windowStart || row.windowEnd ? (
        <span className={CELL.date}>{formatWindowRange(row.windowStart, row.windowEnd)}</span>
      ) : (
        <EmptyCell />
      ),
  },
  {
    key: "warehouse",
    header: L.warehouse,
    cell: (row) => (
      <StackText
        main={row.warehouseName ?? row.warehouseCode}
        sub={row.warehouseName ? row.warehouseCode : null}
      />
    ),
  },
  {
    key: "state",
    header: L.state,
    cell: (row) =>
      row.state === "RELEASED" ? (
        <StatusDot domain="order" status="Completed" label={L.stateLabels.RELEASED} size="sm" />
      ) : (
        <StatusDot domain="order" status="Ready" label={L.stateLabels.RELEASABLE} size="sm" />
      ),
  },
  {
    key: "cartons",
    header: L.cartons,
    align: "right",
    cell: (row) =>
      row.cartons == null ? (
        <EmptyCell />
      ) : (
        <span className={CELL.number}>{formatNumber(row.cartons)}</span>
      ),
  },
];

/**
 * "Đợt giao đủ hàng, chờ xuất kho" (soát luồng L7): đích của hàng việc cùng tên trên trang chủ Quản lý kho — đọc đúng lệnh
 * mà hàng việc đếm (`GET /orders/releasable-batches`), mỗi dòng mở trang đơn để bấm "Xuất kho đợt N". Mở ở Tất cả (cả đợt
 * đã xuất kho, đơn vừa thao tác ở trên cùng — owner WF04); lọc nhanh "Chờ xuất" = đúng tập mà hàng việc đếm. UI-only — Backend
 * phải re-check (`sales-order-releases:UPDATE`, phạm vi kho).
 */
export function ReleasableBatchList() {
  useBreadcrumbLabel(ROUTE_SEGMENT, L.title);
  return (
    <OrderPermissionGate permissions={[ORDER_PERMISSIONS.release]} variant="list">
      <ReleasableBatchListContent />
    </OrderPermissionGate>
  );
}

function ReleasableBatchListContent() {
  const [status, setStatus] = useQueryState("status", parseAsStringLiteral(STATUS_FILTERS));
  const query = useReleasableBatches(status ?? "ALL");
  // Vào bằng nút của toast sau "Giao lại" (`?highlight=đơn:đợt`): đợt của ca nổi lên rồi mờ
  const highlight = useRowHighlight(!!query.data);
  const toolbar = (
    <ListToolbar<StatusFilter, never, never>
      controlsIn="summary"
      filterPanel={<></>}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={status ? [status] : []}
      // Một lọc duy nhất: tick là "Chờ xuất", tick lại là Tất cả
      onToggleStatus={(value) => void setStatus(status === value ? null : value)}
      onClearStatuses={() => void setStatus(null)}
      hasStatusFilter={status !== null}
      summaryItems={[
        {
          label: L.filter.status,
          value: status ? L.stateLabels[status] : L.filter.all,
          active: status !== null,
          onClear: () => void setStatus(null),
        },
      ]}
      onResetAll={() => void setStatus(null)}
      resetDisabled={status === null}
    />
  );
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.title}</h1>
      {toolbar}
      {query.isPending ? (
        <OrderTableSkeleton />
      ) : query.isError ? (
        <OrderLoadError inline error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          {query.data.total > query.data.items.length && (
            <p className="text-ink-secondary mb-2 text-[0.8125rem]">
              {L.truncated(query.data.items.length, query.data.total)}
            </p>
          )}
          <DataTable
            columns={COLUMNS}
            data={query.data.items}
            rowKey={(row) => `${row.orderId}:${row.deliveryBatchId ?? "order"}`}
            caption={L.caption}
            rowHighlight={(row) =>
              highlight.phaseOf(`${row.orderId}:${row.deliveryBatchId ?? "order"}`)
            }
            stickyHeader
            emptyState={
              <EmptyState
                title={status ? L.emptyReleasable : L.empty}
                className="rounded-none border-0 bg-transparent whitespace-normal"
              />
            }
          />
        </>
      )}
    </div>
  );
}
