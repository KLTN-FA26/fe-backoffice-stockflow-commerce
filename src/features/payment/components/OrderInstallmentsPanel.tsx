"use client";

import { useState } from "react";
import { ReceiptText } from "lucide-react";

import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { ApiError } from "@/lib/api/error";
import { usePermissionChecker } from "@/lib/auth/components/Can";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { PanelState } from "@/components/shared/PanelState";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";

import { anyReduced, installmentTotals } from "../installment-reduced";
import { withRemaindersAfterParents } from "../installment-split";
import { allowedInstallmentActions } from "../lifecycle";
import { useOrderInstallments } from "../queries";
import { useReturnLoad } from "../return-load";
import { installmentRef } from "../selectors";

import { buildInstallmentColumns } from "./installment-columns";
import { OrderMoneyLinks, OrderPlanNote } from "./OrderPlanNotes";
import { MoneyCell, OrderPaymentStatusDot } from "./primitives";
import { useRecordedReceipt } from "./ReceiptRecordedNotice";
import { RecordReceiptDialog } from "./RecordReceiptDialog";

import type { ReactNode } from "react";
import type { Installment, OrderInstallments } from "../types";
import type { InstallmentContractLine } from "./installment-columns";

const L = PAYMENT_LABELS.order;
const TITLE = PAYMENT_LABELS.installments.pageTitle;

interface OrderInstallmentsPanelProps {
  orderId: string;
  /** What the contract says about an installment, when the page has read the contract. */
  contractLineOf?: (row: Installment) => InstallmentContractLine | undefined;
}

/**
 * The one place an order's installments are listed (docs 15 §5.2): what each asks, what a reduction took off (P8, BR-37),
 * what came in, what is left and what blocks the handover (BR-08), with the sum under every money column — and "Lập phiếu
 * thu" on the rows that take money, for whoever may record a receipt. The order page and the installments page of an order
 * both show this table, so no figure is told twice. UI-only — Backend phải re-check (`payment-receipts:CREATE`).
 */
export function OrderInstallmentsPanel({ orderId, contractLineOf }: OrderInstallmentsPanelProps) {
  const can = usePermissionChecker();
  const canRead = can(PAYMENT_INSTALLMENT_PERMISSIONS.read);
  const query = useOrderInstallments(orderId, canRead);
  const [recording, setRecording] = useState<Installment | null>(null);
  const recorded = useRecordedReceipt(useReturnLoad());
  if (!canRead) return null;

  const plan = query.data;
  // An order without a payment plan answers 404 (C-7): that is "none yet", not a failure.
  const noPlan = query.error instanceof ApiError && query.error.status === 404;
  if (!plan || plan.installments.length === 0)
    return (
      <DetailPanel title={TITLE}>
        <PanelState
          pending={query.isPending}
          failed={query.isError && !noPlan && L.loadError}
          empty={L.none}
          onRetry={() => void query.refetch()}
        />
      </DetailPanel>
    );

  const recordable = plan.installments.some((row) =>
    allowedInstallmentActions(row, can).includes("recordReceipt"),
  );
  const columns = buildInstallmentColumns(
    recordable
      ? (row) =>
          allowedInstallmentActions(row, can).includes("recordReceipt") ? (
            <RowActionsMenu
              label={`Thao tác với ${installmentRef(row)}`}
              actions={[
                {
                  label: PAYMENT_LABELS.receipts.createAction,
                  icon: ReceiptText,
                  onSelect: () => setRecording(row),
                },
              ]}
            />
          ) : null
      : undefined,
    [
      "contract",
      "order",
      "customer",
      "milestone",
      "batch",
      ...(anyReduced(plan.installments) ? [] : (["reduced"] as const)),
    ],
    contractLineOf,
    // A handful of rows that fit the page: nothing to sort, no first column to hold on to
  ).map((column) => ({ ...column, sortable: false, sticky: undefined }));

  return (
    <div className="space-y-5">
      {recorded.notice}
      <DetailPanel
        title={TITLE}
        count={plan.installments.length}
        progress={plan.paymentStatus && <OrderPaymentStatusDot status={plan.paymentStatus} />}
        description={<OrderPlanNote plan={plan} />}
        actions={<OrderMoneyLinks plan={plan} />}
        flush
      >
        <DataTable
          columns={columns}
          // P8 (BR-38): the "remainder" installment stands right under the one it was split from
          data={withRemaindersAfterParents(plan.installments)}
          rowKey={(row) => row.installmentId}
          label={TITLE}
          dense
          allRows
          totals={totalsRow(plan)}
        />
      </DetailPanel>
      <RecordReceiptDialog
        installment={recording}
        onClose={() => setRecording(null)}
        onRecorded={recorded.onRecorded}
      />
    </div>
  );
}

function totalsRow(plan: OrderInstallments): Partial<Record<string, ReactNode>> | undefined {
  const totals = installmentTotals(plan);
  if (!totals || plan.installments.length < 2) return undefined;
  const money = (amount: number) => <MoneyCell amount={amount} currency={plan.currency} plain />;
  return {
    installment: totals.partial ? L.totalsLive : L.totals,
    amount: money(totals.amount),
    reduced: money(totals.reduced),
    paid: money(totals.paid),
    outstanding: money(totals.outstanding),
  };
}
