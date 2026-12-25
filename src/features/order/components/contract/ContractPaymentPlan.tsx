"use client";

import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { formatMoney } from "@/lib/format/money";
import { CollapsibleRow } from "@/components/shared/MoreToggle";

import { useOrderInstallmentsSummary } from "../../queries";
import { isPastContract } from "../../selectors";

import { ContractScheduleTables } from "./ContractScheduleTables";

import type { PermissionCode } from "@/lib/auth";
import type { SalesContract } from "../../sales-contract-schemas";
import type { Order } from "../../types";

/**
 * The payment plan written in the contract, shown only as far as the installments below do not already tell it: in full
 * while there are none to read, closed once they have moved away from what was signed (a short delivery split one, an
 * amendment changed one), not at all while they match line by line.
 */
export function ContractPaymentPlan({
  contract,
  order,
  can,
}: {
  contract: SalesContract;
  order: Order;
  can: (code: PermissionCode) => boolean;
}) {
  const readsInstallments =
    isPastContract(order.status) && can(PAYMENT_INSTALLMENT_PERMISSIONS.read);
  const installments = useOrderInstallmentsSummary(order.orderId, { enabled: readsInstallments });
  const rows = installments.data?.installments;
  const plan = (
    <ContractScheduleTables
      contract={contract}
      section="payment"
      money={(amount) => formatMoney(amount, contract.totals.currency)}
    />
  );
  if (!readsInstallments || installments.isError || rows?.length === 0) return plan;
  const changed =
    !!rows &&
    contract.paymentPlan.some(
      (line) => !rows.some((row) => row.seq === line.seq && row.amount === line.amount),
    );
  if (!changed) return null;
  return (
    <CollapsibleRow title={ORDER_CONTRACT_LABELS.schedule.signedPayment}>{plan}</CollapsibleRow>
  );
}
