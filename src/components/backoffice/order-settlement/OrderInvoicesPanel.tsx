"use client";

import Link from "next/link";

import { ORDER_SETTLEMENT_LABELS } from "@/constants";
import {
  EINVOICE_PERMISSIONS,
  EINVOICE_ROUTES,
  EINVOICE_STATUS_BY_API,
} from "@/constants/einvoice";
import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { useCan } from "@/lib/auth/components/Can";
import { formatMoney } from "@/lib/format";
import { invoiceReference } from "@/features/einvoice";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { PanelState } from "@/components/shared/PanelState";
import { StatusDot } from "@/components/shared/StatusDot";
import { CELL } from "@/components/shared/column-helpers";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { EInvoiceListItem } from "@/features/einvoice";

const L = ORDER_SETTLEMENT_LABELS.invoices;
const C = EINVOICE_LABELS.columns;

const COLUMNS: ColumnDef<EInvoiceListItem>[] = [
  {
    key: "reference",
    header: C.reference,
    className: "min-w-40",
    cell: (row) => (
      <Link className={`${CELL.code} hover:underline`} href={EINVOICE_ROUTES.detail(row.id)}>
        {invoiceReference(row)}
      </Link>
    ),
  },
  {
    key: "status",
    header: C.status,
    cell: (row) => <StatusDot domain="invoice" status={EINVOICE_STATUS_BY_API[row.status]} />,
  },
  {
    key: "shipment",
    header: C.shipment,
    className: "w-full",
    cell: (row) =>
      row.shipmentCode ? (
        <span className={CELL.ref}>{row.shipmentCode}</span>
      ) : (
        <span className={CELL.text}>{EINVOICE_LABELS.detail.remainderFees}</span>
      ),
  },
  {
    key: "grandTotal",
    header: C.grandTotal,
    align: "right",
    cell: (row) => (
      <span className="text-ink-primary font-medium whitespace-nowrap">
        {formatMoney(row.grandTotal, "VND")}
      </span>
    ),
  },
];

/**
 * The order's e-invoices, one per shipment (docs 21 BR-01). A draft comes with each delivery; the ones still missing are
 * drawn up from "Điều kiện hoàn tất" below, everything else from the invoice list, filtered to this order.
 */
export function OrderInvoicesPanel({
  orderId,
  invoices,
  pending,
  onRetry,
}: {
  orderId: string;
  invoices: readonly EInvoiceListItem[];
  pending: boolean;
  /** Set when the invoices could not be loaded. */
  onRetry?: () => void;
}) {
  const canCreate = useCan(EINVOICE_PERMISSIONS.create);
  return (
    <DetailPanel
      title={L.title}
      count={invoices.length || undefined}
      flush={invoices.length > 0}
      actions={
        <PermittedLink
          permission={EINVOICE_PERMISSIONS.viewPage}
          href={EINVOICE_ROUTES.ofOrder(orderId)}
          className="text-accent-text text-[0.8125rem] hover:underline"
          fallback={null}
        >
          {canCreate ? L.openOrDrawUp : L.open}
        </PermittedLink>
      }
    >
      {invoices.length > 0 ? (
        <DataTable
          columns={COLUMNS}
          data={[...invoices]}
          rowKey={(row) => row.id}
          label={L.title}
          dense
          allRows
        />
      ) : (
        <PanelState
          pending={pending}
          failed={onRetry && L.loadError}
          empty={L.none}
          onRetry={onRetry}
        />
      )}
    </DetailPanel>
  );
}
