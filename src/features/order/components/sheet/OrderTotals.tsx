import { ORDER_FINANCE_LABELS as F } from "@/constants";
import { ORDER_DOCUMENT_LABELS as D } from "@/constants/labels-order-document";

import { ApiError } from "@/lib/api/error";
import { formatMoney } from "@/lib/format";
import { toLocalIsoDate } from "@/lib/format/date";

import { DocumentTotal, DocumentTotals } from "@/components/shared/DocumentSheet";
import { Skeleton } from "@/components/ui/skeleton";

import { installmentDue } from "../../selectors";

import type { UseQueryResult } from "@tanstack/react-query";
import type { OrderInstallmentsSummary } from "../../installments-summary-api";
import type { Order } from "../../types";

const M = D.money;
const NOTE = "text-ink-secondary block text-xs leading-4";

type PaymentQuery = UseQueryResult<OrderInstallmentsSummary, unknown>;

/**
 * What the customer has paid and what is left, as an invoice ends: the BE's figures (`GET /installments/orders/{id}`).
 * Cancelling an order closes its open installments and the BE then calls it PAID, which says nothing about the money: no
 * "Đã thu đủ" then.
 */
function CollectedRows({ query, cancelled }: { query: PaymentQuery; cancelled: boolean }) {
  if (query.isPending)
    return query.fetchStatus === "idle" ? null : (
      <DocumentTotal label={M.collected}>
        <Skeleton className="ml-auto h-5 w-28" aria-hidden="true" />
      </DocumentTotal>
    );
  if (query.isError)
    return query.error instanceof ApiError && query.error.status === 404 ? null : (
      <DocumentTotal label={M.collected} muted>
        {D.failed}
      </DocumentTotal>
    );
  const { installments, paid, currency, paymentStatus } = query.data;
  if (installments.length === 0) return null;
  const today = toLocalIsoDate(new Date().toISOString());
  const days = Math.max(...installments.map((item) => installmentDue(item, today).daysOverdue));
  const left = query.data.outstanding ?? null;
  const owing = left !== null && left > 0;
  const overdue = days > 0 && (
    <span className="text-danger block text-xs leading-4">{M.overdue(days)}</span>
  );
  return (
    <>
      <DocumentTotal
        label={M.collected}
        notes={
          <>
            {paymentStatus === "PAID" && !cancelled && (
              <span className={NOTE}>{M.collectedInFull}</span>
            )}
            {!owing && overdue}
          </>
        }
      >
        {formatMoney(paid, currency)}
      </DocumentTotal>
      {owing && (
        <DocumentTotal label={M.outstanding} notes={overdue}>
          {formatMoney(left, currency)}
        </DocumentTotal>
      )}
    </>
  );
}

/**
 * What the order comes to, the last thing on its sheet (4B-3): goods and fees before tax, the tax, the total; then what
 * has been paid of it. The BE's figures only: an amount it does not send is left out, never shown as 0.
 */
export function OrderTotals({ order, payment }: { order: Order; payment: PaymentQuery }) {
  const { currency, totalAmount, netAmount, taxAmount, effectiveTotal } = order;
  if (totalAmount === null) return null;
  const money = (value: number) => formatMoney(value, currency);
  return (
    <DocumentTotals label={M.title}>
      {netAmount !== null && (
        <DocumentTotal label={order.fees.length > 0 ? F.netWithFees : F.net}>
          {money(netAmount)}
        </DocumentTotal>
      )}
      {taxAmount !== null && <DocumentTotal label={F.tax}>{money(taxAmount)}</DocumentTotal>}
      <DocumentTotal label={F.total} strong>
        {money(totalAmount)}
      </DocumentTotal>
      {effectiveTotal !== null && effectiveTotal !== totalAmount && (
        <DocumentTotal label={F.effectiveTotal}>{money(effectiveTotal)}</DocumentTotal>
      )}
      <CollectedRows query={payment} cancelled={order.status === "Cancelled"} />
    </DocumentTotals>
  );
}
