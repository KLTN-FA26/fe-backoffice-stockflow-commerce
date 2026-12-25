"use client";

import { AlertTriangle } from "lucide-react";

import { EINVOICE_ROUTES } from "@/constants/einvoice";
import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { ADMIN_ROUTES } from "@/constants";
import { moneyTableColumns } from "@/components/shared/MoneyTableColumns";
import { CELL } from "@/components/shared/column-helpers";

import { invoiceReference, lateIssueBadge } from "../selectors";

import {
  CodeLink,
  DateCell,
  EInvoiceStatusDot,
  LateBadge,
  MoneyCell,
  TypeText,
} from "./primitives";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { EInvoiceListItem } from "../types";

const C = EINVOICE_LABELS.columns;

/** Cột của bảng theo thứ tự hiện — cũng là danh sách "Ẩn hiện cột". */
export const EINVOICE_COLUMN_KEYS = [
  "reference",
  "status",
  "type",
  "order",
  "buyer",
  "issueDate",
  "dueAt",
  "grandTotal",
] as const;
export type EInvoiceColumn = (typeof EINVOICE_COLUMN_KEYS)[number];
export const EINVOICE_LOCKED_COLUMNS: readonly EInvoiceColumn[] = ["reference"];
export const EINVOICE_COLUMN_LABELS = {
  reference: C.reference,
  type: C.type,
  order: C.order,
  buyer: C.buyer,
  issueDate: C.issueDate,
  dueAt: C.dueAt,
  grandTotal: C.grandTotal,
  status: C.status,
} satisfies Record<EInvoiceColumn, string>;

/**
 * Cột danh sách hoá đơn (docs 21 §3 Output). Hạn phát hành chỉ có nghĩa khi chưa phát hành: quá hạn
 * → biểu tượng cảnh báo (ngày lập = ngày giao, docs 21 §4.1 bước 3, open-questions G8).
 */
export const EINVOICE_COLUMNS: ColumnDef<EInvoiceListItem>[] = moneyTableColumns(
  [
    {
      key: "reference",
      header: C.reference,
      cell: (row) => (
        <CodeLink href={EINVOICE_ROUTES.detail(row.id)}>{invoiceReference(row)}</CodeLink>
      ),
    },
    { key: "status", header: C.status, cell: (row) => <EInvoiceStatusDot status={row.status} /> },
    {
      key: "type",
      header: C.type,
      cell: (row) => (
        <div className="w-28 whitespace-normal">
          <TypeText type={row.type} adjusted={row.adjusted} direction={row.direction} />
        </div>
      ),
    },
    {
      key: "order",
      header: C.order,
      // Lô giao nằm dưới số đơn (một cột thay hai): bảng vừa 1280 px, cột tiền không bị đẩy ra ngoài khung.
      cell: (row) => (
        <div className="min-w-0">
          {row.orderNumber ? (
            <CodeLink href={ADMIN_ROUTES.orders.payment(row.orderId)}>{row.orderNumber}</CodeLink>
          ) : null}
          {row.shipmentCode && (
            <div className="text-ink-tertiary font-mono text-xs" title={C.shipment}>
              {row.shipmentCode}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "buyer",
      header: C.buyer,
      cell: (row) => (
        <div className="min-w-0" title={row.buyerName ?? undefined}>
          <div className={`${CELL.name} line-clamp-2`}>{row.buyerName ?? "—"}</div>
          <div className={CELL.sub}>{row.buyerTaxCode ?? C.noTaxCode}</div>
        </div>
      ),
    },
    {
      key: "issueDate",
      header: C.issueDate,
      align: "right",
      cell: (row) => {
        const late = lateIssueBadge(row);
        return (
          <span className="inline-flex items-center gap-1.5">
            {late && <LateBadge label={late} />}
            <DateCell iso={row.issueDate} />
          </span>
        );
      },
    },
    {
      key: "dueAt",
      header: C.dueAt,
      align: "right",
      cell: (row) =>
        row.issuedAt ? (
          <span className="text-ink-tertiary">—</span>
        ) : (
          <span className="inline-flex items-center gap-1">
            {row.overdue && (
              <AlertTriangle aria-label={C.overdue} className="text-dot-danger size-3.5" />
            )}
            <DateCell iso={row.issueDueAt} />
          </span>
        ),
    },
    {
      key: "grandTotal",
      header: C.grandTotal,
      align: "right",
      cell: (row) => <MoneyCell amount={row.grandTotal} />,
    },
  ],
  { reference: "code", order: "code", issueDate: "date", dueAt: "date" },
);
