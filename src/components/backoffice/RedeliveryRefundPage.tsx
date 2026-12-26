"use client";

import { RedeliveryRefundList } from "@/features/order";
import { PayeeBankAccount, useCanReadPayeeAccount } from "@/features/payment";

/**
 * "Phí giao lại phải hoàn" with the customer's bank account of the payment module in its dialog: the two features do not
 * import each other, so they meet here.
 */
export function RedeliveryRefundPage() {
  const canReadAccount = useCanReadPayeeAccount();
  return (
    <RedeliveryRefundList
      bankAccount={canReadAccount ? (orderId) => <PayeeBankAccount orderId={orderId} /> : undefined}
    />
  );
}
