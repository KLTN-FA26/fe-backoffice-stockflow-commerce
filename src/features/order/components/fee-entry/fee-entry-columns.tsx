"use client";

import Link from "next/link";

import {
  ADMIN_ROUTES,
  CUSTOMER_FAULT_FEE_LABELS as L,
  FAILURE_CASE_LABELS,
  SHIPMENT_PERMISSIONS,
} from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { Button } from "@/components/ui/button";
import { CELL } from "@/components/shared/column-helpers";

import { surchargeAddressLine } from "../../fee-entry-schemas";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PendingRedeliveryFee, SurchargeView } from "../../fee-entry-schemas";

/**
 * Cột của hai danh sách phí chờ Kế toán nhập (HOP-DONG-API-L6 §D, §E); cột "Nhập phí" chỉ khi có `onEnter`. Số đơn mở phần
 * tiền của đơn như ở mọi màn tiền: khoản phí ghi xong nằm ở đó.
 */

const RC = L.redelivery.columns;
const META = "text-ink-tertiary text-xs tabular-nums";

export function redeliveryFeeColumns(onEnter: ((row: PendingRedeliveryFee) => void) | null) {
  const list: ColumnDef<PendingRedeliveryFee>[] = [
    {
      key: "order",
      header: RC.order,
      cell: ({ failure }) => (
        <Link
          href={ADMIN_ROUTES.orders.payment(failure.orderId)}
          className={`${CELL.code} hover:underline`}
        >
          {failure.orderNumber}
        </Link>
      ),
    },
    {
      key: "customer",
      header: RC.customer,
      className: "min-w-40 whitespace-normal",
      cell: ({ failure }) => (
        <div className="flex flex-col">
          <CustomerName
            id={failure.customerId}
            name={failure.customerName}
            code={failure.customerCode}
            className={CELL.name}
          />
          {failure.customerName && failure.customerCode && (
            <span className={CELL.sub}>{failure.customerCode}</span>
          )}
        </div>
      ),
    },
    {
      key: "shipment",
      header: RC.shipment,
      cell: ({ failure }) =>
        failure.shipmentCode ? (
          <PermittedLink
            permission={SHIPMENT_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.shipments.detail(failure.shipmentId)}
            className={`${CELL.code} hover:underline`}
            plainClassName={CELL.ref}
          >
            {failure.shipmentCode}
          </PermittedLink>
        ) : (
          <span className={CELL.empty}>—</span>
        ),
    },
    {
      key: "decision",
      header: RC.decision,
      cell: ({ decision }) =>
        decision.decision === "UNKNOWN"
          ? FAILURE_CASE_LABELS.statuses.UNKNOWN
          : FAILURE_CASE_LABELS.decisions[decision.decision],
    },
    {
      key: "decidedAt",
      header: RC.decidedAt,
      cell: ({ decision }) => (
        <div className="flex flex-col">
          <span className={CELL.date}>{formatDateTime(decision.decidedAt)}</span>
          {decision.decidedByName && <span className={CELL.sub}>{decision.decidedByName}</span>}
        </div>
      ),
    },
  ];
  if (!onEnter) return list;
  return [
    ...list,
    {
      key: "action",
      header: RC.action,
      align: "right",
      cell: (row) => (
        <Button type="button" size="sm" variant="outline" onClick={() => onEnter(row)}>
          {L.enter}
        </Button>
      ),
    } satisfies ColumnDef<PendingRedeliveryFee>,
  ];
}

const AC = L.address.columns;

export function addressSurchargeColumns(onEnter: ((row: SurchargeView) => void) | null) {
  const list: ColumnDef<SurchargeView>[] = [
    {
      key: "order",
      header: AC.order,
      cell: (row) => (
        <Link
          href={ADMIN_ROUTES.orders.payment(row.orderId)}
          className={`${CELL.code} hover:underline`}
        >
          {row.orderNumber ?? "—"}
        </Link>
      ),
    },
    {
      key: "change",
      header: AC.change,
      className: "min-w-56 whitespace-normal",
      cell: (row) => (
        <div className="flex flex-col">
          <span className={CELL.name}>{surchargeAddressLine(row.next) ?? "—"}</span>
          {row.previous && (
            <span className={`${META} line-through`}>{surchargeAddressLine(row.previous)}</span>
          )}
        </div>
      ),
    },
    {
      key: "note",
      header: AC.note,
      // The accountant prices the change by this note, so all of it shows
      className: "min-w-48 whitespace-normal",
      cell: (row) => <span className={CELL.text}>{row.note ?? "—"}</span>,
    },
    {
      key: "changedAt",
      header: AC.changedAt,
      cell: (row) => (
        <span className={CELL.date}>{row.changedAt ? formatDateTime(row.changedAt) : "—"}</span>
      ),
    },
  ];
  if (!onEnter) return list;
  return [
    ...list,
    {
      key: "action",
      header: AC.action,
      align: "right",
      cell: (row) => (
        <Button type="button" size="sm" variant="outline" onClick={() => onEnter(row)}>
          {L.enter}
        </Button>
      ),
    } satisfies ColumnDef<SurchargeView>,
  ];
}
