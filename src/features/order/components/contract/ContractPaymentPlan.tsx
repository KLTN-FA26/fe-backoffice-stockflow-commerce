"use client";

import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";

import { DocumentSheet } from "@/components/shared/DocumentSheet";
import { CollapsibleRow } from "@/components/shared/MoreToggle";

import { useOrderInstallmentsSummary } from "../../queries";
import { isPastContract } from "../../selectors";

import { ContractPaymentTable } from "./ContractPaymentTable";

import type { PermissionCode } from "@/lib/auth";
import type { SalesContract } from "../../sales-contract-schemas";
import type { Order } from "../../types";

/**
 * Where the payment plan of the contract is read, as far as the installments of the order do not already tell it:
 * - `contract`: on the contract's own sheet, while there are no installments to read;
 * - `moved`: folded away above the installments, once they have moved from what was signed (a short delivery split one, an
 *   amendment changed one);
 * - `null`: nowhere, they still match line by line (or are being loaded).
 */
export function usePaymentPlanPlace({
  contract,
  order,
  can,
}: {
  contract: SalesContract;
  order: Order;
  can: (code: PermissionCode) => boolean;
}): "contract" | "moved" | null {
  const readsInstallments =
    isPastContract(order.status) && can(PAYMENT_INSTALLMENT_PERMISSIONS.read);
  const installments = useOrderInstallmentsSummary(order.orderId, { enabled: readsInstallments });
  const rows = installments.data?.installments;
  if (!readsInstallments || installments.isError || rows?.length === 0) return "contract";
  const changed =
    !!rows &&
    contract.paymentPlan.some(
      (line) => !rows.some((row) => row.seq === line.seq && row.amount === line.amount),
    );
  return changed ? "moved" : null;
}

/** The plan as it was signed, one press away from the installments that have since moved. */
export function SignedPaymentPlan({ contract }: { contract: SalesContract }) {
  const title = ORDER_CONTRACT_LABELS.schedule.signedPayment;
  return (
    <CollapsibleRow title={title}>
      <DocumentSheet label={title}>
        <ContractPaymentTable contract={contract} />
      </DocumentSheet>
    </CollapsibleRow>
  );
}
