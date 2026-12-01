"use client";

import Link from "next/link";
import { ListChecks, PackageOpen } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import {
  QUARANTINE_RETURN_LABELS,
  QUARANTINE_RETURN_STATE_TONE,
} from "@/constants/labels-quarantine-returns";
import { RETURN_ROUTES } from "@/constants/returns";

import { formatNumber } from "@/lib/format";
import { formatDateTime } from "@/lib/format/date";

import { DeliveryFailureCaseDot } from "@/components/backoffice/DeliveryFailureCaseDot";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";

import { awaitingDecisionCount } from "../quarantine-return-selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type {
  QuarantinedReturn,
  QuarantinedReturnCarton,
} from "../quarantine-return-schemas";

/**
 * Cột của màn hàng hoàn đang cách ly (WF-05, docs 20 §4.4): danh sách phiếu hoàn theo đơn, và LPN dự kiến của một phiếu.
 */

const L = QUARANTINE_RETURN_LABELS;
const LINK = `${CELL.code} hover:underline`;

/** Mã chứng từ có link — dừng lan sự kiện để bấm link không chọn dòng. */
function CodeLink({ href, text }: { href: string | null; text: string | null | undefined }) {
  if (!text) return <EmptyCell />;
  if (!href) return <span className={CELL.ref}>{text}</span>;
  return (
    <Link href={href} className={LINK} onClick={(event) => event.stopPropagation()}>
      {text}
    </Link>
  );
}

export function returnListColumns(
  onOpen: (receiptId: string) => void,
): ColumnDef<QuarantinedReturn>[] {
  return [
    {
      key: "order",
      header: L.columns.order,
      cell: ({ origin }) => (
        <CodeLink
          text={origin.orderNumber}
          href={origin.orderId ? ADMIN_ROUTES.orders.detail(origin.orderId) : null}
        />
      ),
    },
    {
      key: "shipment",
      header: L.columns.shipment,
      cell: ({ origin }) =>
        origin.returnRequestId ? (
          <CodeLink text={origin.rmaNumber} href={RETURN_ROUTES.detail(origin.returnRequestId)} />
        ) : (
          <CodeLink
            text={origin.shipmentCode}
            href={origin.shipmentId ? ADMIN_ROUTES.shipments.detail(origin.shipmentId) : null}
          />
        ),
    },
    {
      key: "receipt",
      header: L.columns.receipt,
      cell: ({ origin }) => (
        <CodeLink
          text={origin.returnReceiptNumber}
          href={RETURN_ROUTES.receipts.detail(origin.returnReceiptId)}
        />
      ),
    },
    {
      key: "failureCase",
      header: L.columns.failureCase,
      cell: ({ origin }) => (
        <DeliveryFailureCaseDot
          status={origin.deliveryFailureCaseStatus}
          orderId={origin.orderId}
        />
      ),
    },
    {
      key: "receivedAt",
      header: L.columns.receivedAt,
      cell: ({ origin }) =>
        origin.receivedAt ? (
          <span className={CELL.date}>{formatDateTime(origin.receivedAt)}</span>
        ) : (
          <EmptyCell />
        ),
    },
    {
      key: "cartons",
      header: L.columns.cartons,
      align: "right",
      cell: (entry) => (
        <span className={CELL.number}>
          {L.cartonsCount(awaitingDecisionCount(entry), entry.cartons.length)}
        </span>
      ),
    },
    rowActionsColumn((entry) => ({
      label: `${L.columns.action} — ${
        entry.origin.returnReceiptNumber ?? entry.origin.returnReceiptId
      }`,
      actions: [
        { label: L.open, icon: ListChecks, onSelect: () => onOpen(entry.origin.returnReceiptId) },
      ],
    })),
  ];
}

export function returnCartonColumns(
  onOpen: (lpn: string) => void,
): ColumnDef<QuarantinedReturnCarton>[] {
  return [
    {
      key: "lpn",
      header: L.cartonColumns.lpn,
      sortable: true,
      compare: (a, b) => a.lpn.localeCompare(b.lpn, "vi"),
      cell: (carton) => <span className={CELL.code}>{carton.lpn}</span>,
    },
    {
      key: "sku",
      header: L.cartonColumns.sku,
      cell: (carton) => <span className={CELL.ref}>{carton.sku}</span>,
    },
    {
      key: "lot",
      header: L.cartonColumns.lot,
      cell: (carton) =>
        carton.lotNumber ? <span className={CELL.ref}>{carton.lotNumber}</span> : <EmptyCell />,
    },
    {
      key: "quantity",
      header: L.cartonColumns.quantity,
      align: "right",
      cell: (carton) => <span className={CELL.number}>{formatNumber(carton.quantity)}</span>,
    },
    {
      key: "location",
      header: L.cartonColumns.location,
      cell: (carton) => <span className={CELL.ref}>{carton.locationCode}</span>,
    },
    {
      key: "state",
      header: L.cartonColumns.state,
      cell: (carton) => (
        <StatusDot
          domain="stock"
          status={QUARANTINE_RETURN_STATE_TONE[carton.state]}
          label={L.stateLabels[carton.state]}
          size="sm"
        />
      ),
    },
    rowActionsColumn((carton) => ({
      label: `${L.cartonColumns.action} — ${carton.lpn}`,
      actions: [{ label: L.handle, icon: PackageOpen, onSelect: () => onOpen(carton.lpn) }],
    })),
  ];
}

