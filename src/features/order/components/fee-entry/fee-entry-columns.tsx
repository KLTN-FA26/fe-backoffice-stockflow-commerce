"use client";

import Link from "next/link";

import { ADMIN_ROUTES, CUSTOMER_FAULT_FEE_LABELS as L, FAILURE_CASE_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { Button } from "@/components/ui/button";

import { surchargeAddressLine } from "../../fee-entry-schemas";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PendingRedeliveryFee, SurchargeView } from "../../fee-entry-schemas";

/** Cột của hai danh sách phí chờ Kế toán nhập (HOP-DONG-API-L6 §D, §E); cột "Nhập phí" chỉ khi có `onEnter`. */

const RC = L.redelivery.columns;
const MONO = "font-[family-name:var(--font-mono)] text-[0.8125rem]";
const META = "text-ink-tertiary text-xs tabular-nums";

export function redeliveryFeeColumns(onEnter: ((row: PendingRedeliveryFee) => void) | null) {
  const list: ColumnDef<PendingRedeliveryFee>[] = [
    {
      key: "order",
      header: RC.order,
      cell: ({ failure }) => (
        <Link
          href={ADMIN_ROUTES.orders.detail(failure.orderId)}
          className={`text-accent-text font-medium hover:underline ${MONO}`}
        >
          {failure.orderNumber}
        </Link>
      ),
    },
    {
      key: "customer",
      header: RC.customer,
      cell: ({ failure }) => (
        <div className="flex min-w-40 flex-col">
          <span className="text-ink-primary text-[0.8125rem]">{failure.customerName ?? "—"}</span>
          {failure.customerCode && (
            <span className={`${META} ${MONO}`}>{failure.customerCode}</span>
          )}
        </div>
      ),
    },
    {
      key: "shipment",
      header: RC.shipment,
      cell: ({ failure }) => <span className={MONO}>{failure.shipmentCode ?? "—"}</span>,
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
        <span className={META}>
          {formatDateTime(decision.decidedAt)}
          {decision.decidedByName && ` · ${decision.decidedByName}`}
        </span>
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
          href={ADMIN_ROUTES.orders.detail(row.orderId)}
          className={`text-accent-text font-medium hover:underline ${MONO}`}
        >
          {row.orderNumber ?? "—"}
        </Link>
      ),
    },
    {
      key: "change",
      header: AC.change,
      cell: (row) => (
        <div className="flex min-w-48 flex-col">
          <span className="text-ink-primary text-[0.8125rem]">
            {surchargeAddressLine(row.next) ?? "—"}
          </span>
          {row.previous && (
            <span className={`${META} line-through`}>{surchargeAddressLine(row.previous)}</span>
          )}
        </div>
      ),
    },
    {
      key: "note",
      header: AC.note,
      cell: (row) => <span className="text-ink-secondary text-xs">{row.note ?? "—"}</span>,
    },
    {
      key: "changedAt",
      header: AC.changedAt,
      cell: (row) => (
        <span className={META}>{row.changedAt ? formatDateTime(row.changedAt) : "—"}</span>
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
