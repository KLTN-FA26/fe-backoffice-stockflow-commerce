"use client";

import { ADMIN_ROUTES } from "@/constants";
import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { PAYABLE_LABELS } from "@/constants/labels-payment-credit";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { ProfileFact, ProfileFrame, rowFillSpans } from "@/components/shared/ObjectPage";
import { PanelState } from "@/components/shared/PanelState";
import { Skeleton } from "@/components/ui/skeleton";

import { CodeLink, MoneyFact } from "./primitives";
import { PayeeBankAccount, useCanReadPayeeAccount } from "./RefundPayee";

import type { ReactNode } from "react";
import type { OrderRefund } from "../types";
import type { useRefundCustomer } from "./RefundPayee";

const L = PAYMENT_LABELS.refunds;
const P = PAYMENT_LABELS.recordRefundDialog;

type RefundCustomer = ReturnType<typeof useRefundCustomer>;
type Facts = readonly (readonly [string, ReactNode])[];

/** One group of facts filling whole rows of the frame; a fact without a value is left out. */
function FactRow({ facts }: { facts: Facts }) {
  const shown = facts.filter(([, value]) => value);
  const spans = rowFillSpans(shown.length);
  return shown.map(([label, value], index) => (
    <ProfileFact key={label} label={label} span={spans[index]}>
      {value}
    </ProfileFact>
  ));
}

function customerCell({ customer, loading, failed, retry }: RefundCustomer): ReactNode {
  if (customer) return <CustomerName {...customer} />;
  if (failed) return <PanelState failed={P.customerFailed} onRetry={retry} empty={null} />;
  return loading && <Skeleton className="h-5 w-40 max-w-full" />;
}

/**
 * Khung hồ sơ của một đơn phải hoàn (docs 15 §4.5): trả cho ai, vào tài khoản nào, rồi các số tiền. The account is read
 * here, before the transfer, not only in the dialog that records it afterwards; once nothing is left to refund it goes.
 */
export function RefundProfile({
  refund,
  customer,
}: {
  refund: OrderRefund;
  customer: RefundCustomer;
}) {
  const canReadAccount = useCanReadPayeeAccount();
  const feeOwed = refund.feeOwed ?? 0;
  const money = (amount: number) => <MoneyFact amount={amount} currency={refund.currency} />;
  return (
    <ProfileFrame
      label={L.summary}
      footer={
        <div className="space-y-1 text-xs">
          {feeOwed > 0 && <p className="text-warning-ink">{L.orderFeeOwedHint}</p>}
          <p className="text-ink-tertiary">{L.outsideNote}</p>
        </div>
      }
    >
      <FactRow
        facts={[
          [
            PAYMENT_LABELS.columns.order,
            <CodeLink key="order" fact href={ADMIN_ROUTES.orders.payment(refund.orderId)}>
              {refund.orderNumber}
            </CodeLink>,
          ],
          [P.customer, customerCell(customer)],
          [
            P.bankAccount,
            canReadAccount && refund.remaining > 0 && <PayeeBankAccount orderId={refund.orderId} />,
          ],
        ]}
      />
      <FactRow
        facts={[
          [L.refundable, money(refund.refundable)],
          [L.refunded, money(refund.refunded)],
          // P8 (BR-39, docs 15 §5.2): phần khách giữ làm khoản trừ không còn phải hoàn
          [PAYABLE_LABELS.figures.credited, money(refund.credited ?? 0)],
          [L.remaining, money(refund.remaining)],
          [L.orderFeeOwed, feeOwed > 0 && money(feeOwed)],
        ]}
      />
    </ProfileFrame>
  );
}
