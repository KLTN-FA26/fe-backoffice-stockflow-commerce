"use client";

import { CUSTOMER_LEGAL_PROFILE_PERMISSIONS, ORDER_PERMISSIONS } from "@/constants";
import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { useCan } from "@/lib/auth/components/Can";
import { CELL } from "@/components/shared/column-helpers";
import { ConfirmFacts } from "@/components/shared/ConfirmDetails";
import { CopyButton } from "@/components/shared/CopyButton";
import { PanelState } from "@/components/shared/PanelState";
import { Skeleton } from "@/components/ui/skeleton";

import { useRefundPayee } from "../refund-payee";

import type { OrderRefund } from "../types";

const L = PAYMENT_LABELS.recordRefundDialog;

/** The account is on the legal profile, and the customer comes from the order: both rights, or the line is not drawn. */
export function useCanReadPayeeAccount(): boolean {
  const canReadOrder = useCan(ORDER_PERMISSIONS.read);
  return useCan(CUSTOMER_LEGAL_PROFILE_PERMISSIONS.read) && canReadOrder;
}

function usePayee(orderId: string, enabled = true) {
  const canReadOrder = useCan(ORDER_PERMISSIONS.read);
  return useRefundPayee(
    orderId,
    canReadOrder && enabled,
    useCan(CUSTOMER_LEGAL_PROFILE_PERMISSIONS.read),
  );
}

/**
 * Whose money a refund is. The BE names the customer only on what was already recorded as refunded, so before the first
 * transfer the name comes from the order. `loading` / `failed` are about that second read; neither set and no `customer`
 * means this account may not read the order.
 */
export function useRefundCustomer(refund: Pick<OrderRefund, "orderId" | "records">) {
  const recorded = refund.records?.[0];
  const canReadOrder = useCan(ORDER_PERMISSIONS.read);
  const payee = usePayee(refund.orderId, !recorded);
  if (recorded)
    return {
      customer: {
        id: recorded.customerId,
        name: recorded.customerName,
        code: recorded.customerCode,
      },
    };
  return {
    customer: payee.data && {
      id: payee.data.customerId,
      name: payee.data.customerName,
      code: payee.data.taxCode,
    },
    loading: canReadOrder && payee.isPending,
    failed: payee.isError,
    retry: () => void payee.refetch(),
  };
}

/**
 * The bank account a refund goes to, from the customer's legal profile, its number ready to copy into the bank's own
 * screen. No account, and an account that could not be read, are two different sentences. Draw it only for whoever may
 * read it (`useCanReadPayeeAccount`).
 */
export function PayeeBankAccount({ orderId }: { orderId: string }) {
  const payee = usePayee(orderId);
  if (payee.isError)
    return <PanelState failed={L.payeeFailed} onRetry={() => void payee.refetch()} empty={null} />;
  if (payee.isPending) return <Skeleton className="h-5 w-56 max-w-full" />;
  const account = payee.data.bankAccount;
  if (!account) return <span className="text-ink-secondary">{L.noBankAccount}</span>;
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-x-1.5">
      <span className="font-mono tabular-nums">{account.accountNumber}</span>
      <CopyButton value={account.accountNumber} />
      <span>
        {account.bankName} · {account.accountHolder}
      </span>
    </span>
  );
}

/** Who a refund goes to (BO-UX-41): the customer, their tax code and their bank account. Read only, never guessed. */
export function RefundPayee({ orderId }: { orderId: string }) {
  const canReadOrder = useCan(ORDER_PERMISSIONS.read);
  const canReadAccount = useCanReadPayeeAccount();
  const payee = usePayee(orderId);
  if (!canReadOrder) return null;
  return (
    <ConfirmFacts
      facts={[
        [L.customer, payee.isError ? null : <PayeeName key="name" payee={payee.data} />],
        [L.bankAccount, canReadAccount ? <PayeeBankAccount key="bank" orderId={orderId} /> : null],
      ]}
    />
  );
}

function PayeeName({ payee }: { payee: ReturnType<typeof usePayee>["data"] }) {
  if (!payee) return <Skeleton className="h-5 w-40 max-w-full" />;
  return (
    <>
      {payee.customerName ?? "—"}
      {payee.taxCode && <span className={`${CELL.sub} ml-1.5`}>MST {payee.taxCode}</span>}
    </>
  );
}
