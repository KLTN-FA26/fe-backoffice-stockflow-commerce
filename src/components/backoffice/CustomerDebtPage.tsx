"use client";

import { DebtReconciliationAction, useCanReconcileDebt } from "@/features/payment";
import { CustomerDebtView } from "@/features/reporting";

/**
 * The debt page of one customer with "Đối chiếu công nợ" of the payment module on it: the two features do not import each
 * other, so they meet here.
 */
export function CustomerDebtPage({ customerId }: { customerId: string }) {
  const canReconcile = useCanReconcileDebt();
  return (
    <CustomerDebtView
      customerId={customerId}
      reconciliation={
        canReconcile
          ? (name) => <DebtReconciliationAction customerId={customerId} customerName={name} />
          : undefined
      }
    />
  );
}
