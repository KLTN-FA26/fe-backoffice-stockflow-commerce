"use client";

import { useState } from "react";
import Link from "next/link";
import { PackageCheck, Undo2 } from "lucide-react";

import { ADMIN_ROUTES, GOODS_RECEIPT_PERMISSIONS, PRODUCTION_LABELS } from "@/constants";
import { PRODUCTION_HANDOVER_PERMISSIONS } from "@/constants/permissions";
import { usePermissionChecker } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { formatDateTime } from "@/lib/format/date";

import { CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";

import { WithdrawHandoverDialog } from "./WithdrawHandoverDialog";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { OpenHandover, ProductionOrder } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.handover;
const C = L.column;

/**
 * Các lần bàn giao kho chưa đếm xong (BE `openHandovers`) — mỗi lần là một phiếu nhập nháp; số phiếu là link khi đọc được
 * phiếu. Rút bàn giao cần `production-handovers:CREATE`; kho đã đếm thì BE từ chối, hộp thoại nói lý do. Trống thì ẩn mục.
 */
export function OpenHandovers({ order }: { order: ProductionOrder }) {
  const can = usePermissionChecker();
  const [withdrawing, setWithdrawing] = useState<OpenHandover | null>(null);
  const canRead = can(GOODS_RECEIPT_PERMISSIONS.read);
  // UI-only — Backend phải re-check quyền và việc kho đã đếm chưa
  const canWithdraw = can(PRODUCTION_HANDOVER_PERMISSIONS.create);
  const skuOf = new Map(order.lines.map((line) => [line.id, line.sku]));
  const columns: ColumnDef<OpenHandover>[] = [
    {
      key: "receipt",
      header: C.receipt,
      cell: (row) =>
        canRead ? (
          <Link href={ADMIN_ROUTES.receipts.detail(row.receiptId)} className={CELL.code}>
            {row.receiptNumber}
          </Link>
        ) : (
          <span className={CELL.ref}>{row.receiptNumber}</span>
        ),
    },
    {
      key: "openedAt",
      header: C.openedAt,
      cell: (row) => <span className={CELL.date}>{formatDateTime(row.openedAt)}</span>,
    },
    {
      key: "lines",
      header: C.lines,
      cell: (row) => (
        <ul className={CELL.text}>
          {row.lines.map((line) => (
            <li key={line.productionOrderLineId}>
              {L.line(skuOf.get(line.productionOrderLineId) ?? "", formatNumber(line.cartons))}
            </li>
          ))}
        </ul>
      ),
    },
    ...(canWithdraw
      ? [
          {
            key: "actions",
            header: C.actions,
            className: "w-20",
            cell: (row: OpenHandover) => (
              <RowActionsMenu
                label={`${C.actions} — ${row.receiptNumber}`}
                actions={[
                  {
                    label: L.withdraw,
                    icon: Undo2,
                    danger: true,
                    onSelect: () => setWithdrawing(row),
                  },
                ]}
              />
            ),
          },
        ]
      : []),
  ];
  return (
    <>
      {order.openHandovers.length > 0 && (
        <DetailSection title={L.openTitle} icon={PackageCheck} bare>
          <DataTable columns={columns} data={order.openHandovers} rowKey={(row) => row.receiptId} />
        </DetailSection>
      )}
      {withdrawing && (
        <WithdrawHandoverDialog handover={withdrawing} onClose={() => setWithdrawing(null)} />
      )}
    </>
  );
}
