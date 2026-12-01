"use client";

import Link from "next/link";

import { ADMIN_ROUTES, PUTAWAY_COLUMNS as C, PUTAWAY_LABELS } from "@/constants";
import { RETURN_ROUTES } from "@/constants/returns";

import { CELL, EmptyCell } from "@/components/shared/column-helpers";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PutawayTask } from "@/features/putaway/types";

const LINK = `${CELL.code} hover:underline`;

function OriginLink({ href, text }: { href: string | null; text: string | null | undefined }) {
  if (!text) return <EmptyCell />;
  return href ? (
    <Link href={href} className={LINK}>
      {text}
    </Link>
  ) : (
    <span className={CELL.ref}>{text}</span>
  );
}

const byOrigin =
  (pick: (row: PutawayTask) => string | null | undefined) => (a: PutawayTask, b: PutawayTask) =>
    (pick(a) ?? "").localeCompare(pick(b) ?? "", "vi");

/**
 * WF-05 (docs 05 §4.4, 17 §4.15): ba cột nguồn gốc của thùng gỡ cách ly — đơn, shipment hãng hoàn về, phiếu nhập
 * hàng hoàn. BE đọc từ sổ kho của chính thùng (`returnOrigin`), không suy theo SKU; nhiệm vụ của phiếu nhập thường để
 * trống.
 */
export function putawayOriginColumns(): Record<
  typeof C.ORDER | typeof C.SHIPMENT | typeof C.RETURN_RECEIPT,
  ColumnDef<PutawayTask>
> {
  const col = PUTAWAY_LABELS.column;
  return {
    [C.ORDER]: {
      key: C.ORDER,
      header: col[C.ORDER],
      sortable: true,
      compare: byOrigin((row) => row.returnOrigin?.orderNumber),
      cell: (row) => (
        <OriginLink
          text={row.returnOrigin?.orderNumber}
          href={
            row.returnOrigin?.orderId ? ADMIN_ROUTES.orders.detail(row.returnOrigin.orderId) : null
          }
        />
      ),
    },
    [C.SHIPMENT]: {
      key: C.SHIPMENT,
      header: col[C.SHIPMENT],
      cell: (row) => (
        <OriginLink
          text={row.returnOrigin?.shipmentCode}
          href={
            row.returnOrigin?.shipmentId
              ? ADMIN_ROUTES.shipments.detail(row.returnOrigin.shipmentId)
              : null
          }
        />
      ),
    },
    [C.RETURN_RECEIPT]: {
      key: C.RETURN_RECEIPT,
      header: col[C.RETURN_RECEIPT],
      sortable: true,
      compare: byOrigin((row) => row.returnOrigin?.returnReceiptNumber),
      cell: (row) => (
        <OriginLink
          text={row.returnOrigin?.returnReceiptNumber}
          href={
            row.returnOrigin
              ? RETURN_ROUTES.receipts.detail(row.returnOrigin.returnReceiptId)
              : null
          }
        />
      ),
    },
  };
}
