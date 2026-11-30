"use client";

import Link from "next/link";

import { ADMIN_ROUTES, PRODUCTION_LABELS } from "@/constants";
import { PRODUCTION_DISPATCH_PERMISSIONS } from "@/constants/permissions";
import { useCan } from "@/lib/auth";
import { formatNumber } from "@/lib/format";

import { useProductionOrderPage } from "@/features/production-order/queries";
import { productionOrderTotals } from "@/features/production-order/selectors";

import { CELL, dateCell } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { Skeleton } from "@/components/shared/Skeleton";

import { ProductionStatusDot } from "../parts";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ProductionOrder } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.drawUp;
const col = PRODUCTION_LABELS.order.column;

const muted = (text: string) => <p className="text-ink-tertiary py-2 text-sm">{text}</p>;

/**
 * Đơn sản xuất đã lập cho cùng đơn bán (`GET /production-orders?salesOrderId=`) — người lập thấy đơn nào đã có, đợt nào,
 * đến đâu, tránh lập trùng. `seqOf` đổi id đợt → số đợt (từ lịch giao); vắng thì để trống. Cột đơn vị sản xuất chỉ có
 * với `production-dispatch:READ` (§C-G G-2: BE bỏ tên đơn vị với người khác). UI-only — BE kiểm lại.
 */
export function SalesOrderProductionOrders({
  salesOrderId,
  enabled,
  seqOf,
}: {
  salesOrderId: string;
  enabled: boolean;
  seqOf: (batchId: string) => number | undefined;
}) {
  const page = useProductionOrderPage({ salesOrderId }, { enabled });
  const canSeeProducer = useCan(PRODUCTION_DISPATCH_PERMISSIONS.read);
  if (!enabled) return null;
  if (page.isPending) return <Skeleton className="h-16 w-full" />;
  if (page.isError) return muted(L.existingUnavailable);
  const rows = page.data.items;
  if (rows.length === 0) return muted(L.existingEmpty);
  const columns: ColumnDef<ProductionOrder>[] = [
    {
      key: "code",
      header: col.code,
      cell: (row) => (
        <Link href={ADMIN_ROUTES.productionOrders.detail(row.id)} className={CELL.code}>
          {row.code}
        </Link>
      ),
    },
    {
      key: "batch",
      header: L.batch,
      align: "right",
      cell: (row) => <span className={CELL.number}>{seqOf(row.deliveryBatchId) ?? ""}</span>,
    },
    ...(canSeeProducer
      ? [
          {
            key: "producer",
            header: col.producer,
            cell: (row: ProductionOrder) => (
              <span className={CELL.text}>{row.producerName ?? ""}</span>
            ),
          },
        ]
      : []),
    dateCell<ProductionOrder>("needBy", col.needBy, (row) => row.needByDate),
    {
      key: "cartons",
      header: col.cartons,
      align: "right",
      cell: (row) => {
        const totals = productionOrderTotals(row);
        return (
          <span className={CELL.number}>
            {formatNumber(totals.receivedCartons)} / {formatNumber(totals.cartons)}
          </span>
        );
      },
    },
    {
      key: "status",
      header: col.status,
      className: "whitespace-nowrap",
      cell: (row) => <ProductionStatusDot status={row.status} />,
    },
  ];
  return <DataTable columns={columns} data={rows} rowKey={(row) => row.id} />;
}
