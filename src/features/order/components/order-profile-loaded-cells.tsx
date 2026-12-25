import { DELIVERY_BATCH_STATE_LABELS, DELIVERY_SCHEDULE_LABELS } from "@/constants";
import { ORDER_PROFILE_LABELS as L } from "@/constants/labels-order-profile";
import { ApiError } from "@/lib/api/error";
import { formatMoney } from "@/lib/format";
import { toLocalIsoDate } from "@/lib/format/date";
import { Skeleton } from "@/components/ui/skeleton";

import { formatWindowRange } from "../delivery-window-rules";
import { nextDeliveryBatch } from "../flow-selectors";
import { installmentDue } from "../selectors";
import { NOTE } from "./order-profile-cells";

import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { DeliverySchedule } from "../delivery-batch-api";
import type { OrderInstallmentsSummary } from "../installments-summary-api";
import type { ProfileCell } from "./order-profile-cells";

/**
 * A cell read from another call: a placeholder while it loads (so the frame does not jump), a sentence when it fails, no
 * cell when the viewer may not read it (the call is off) or the order has none (404).
 */
function loadedCell<T>(
  label: string,
  query: UseQueryResult<T, unknown>,
  render: (data: T) => ReactNode,
): ProfileCell | null {
  if (query.isSuccess) {
    const value = render(query.data);
    return value === null ? null : { label, value };
  }
  if (query.isPending)
    return query.fetchStatus === "idle"
      ? null
      : { label, value: <Skeleton className="h-5 w-28" aria-hidden="true" /> };
  if (query.error instanceof ApiError && query.error.status === 404) return null;
  return { label, value: <span className="text-ink-secondary font-normal">{L.failed}</span> };
}

/**
 * What the customer has paid, what is left and how late it is: the BE's figures (`GET /installments/orders/{id}`). Cancelling
 * an order closes its open installments and the BE then calls it PAID, which says nothing about the money: no "Đã thu đủ".
 */
export function collectedCell(
  query: UseQueryResult<OrderInstallmentsSummary, unknown>,
  cancelled = false,
): ProfileCell | null {
  return loadedCell(L.collected, query, (summary) => {
    if (summary.installments.length === 0) return null;
    const today = toLocalIsoDate(new Date().toISOString());
    const days = Math.max(
      ...summary.installments.map((installment) => installmentDue(installment, today).daysOverdue),
    );
    const left = summary.outstanding ?? null;
    const amount = left === null ? "" : formatMoney(left, summary.currency);
    return (
      <>
        {formatMoney(summary.paid, summary.currency)}
        {left !== null && left > 0 && <span className={NOTE}>{L.remaining(amount)}</span>}
        {days > 0 && <span className="text-danger block text-xs">{L.overdue(days)}</span>}
        {summary.paymentStatus === "PAID" && !cancelled && (
          <span className={NOTE}>{L.collectedInFull}</span>
        )}
      </>
    );
  });
}

/** When goods leave next: the first delivery batch not delivered yet (docs 17 §5.5); no cell once all of them are. */
export function nextDeliveryCell(
  query: UseQueryResult<DeliverySchedule, unknown>,
): ProfileCell | null {
  return loadedCell(L.nextDelivery, query, ({ batches }) => {
    const batch = nextDeliveryBatch(batches);
    if (!batch) return null;
    return (
      <>
        {formatWindowRange(batch.windowStart, batch.windowEnd)}
        <span className={NOTE}>
          {batches.length > 1 && `${L.batchOf(batch.seq, batches.length)} · `}
          {DELIVERY_BATCH_STATE_LABELS[batch.state]}
          {batch.late && (
            <span className="text-danger font-medium"> · {DELIVERY_SCHEDULE_LABELS.late}</span>
          )}
        </span>
      </>
    );
  });
}
