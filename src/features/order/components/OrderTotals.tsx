import { cn } from "cn";

import { ORDER_FINANCE_LABELS } from "@/constants";
import { CARTON_SURCHARGE_LABELS } from "@/constants/labels-quote-pricing";
import { formatMoney, formatNumber } from "@/lib/format";
import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "@/components/shared/fact-classes";

import type { ReactNode } from "react";
import type { Order } from "../types";

const L = ORDER_FINANCE_LABELS;

/** CARTON_SURCHARGE: "x đ/thùng × n thùng · lý do" from `OrderResponse.Fee`'s parts (pricing round 2). */
function surchargeDetail(fee: Order["fees"][number], currency: string): string | null {
  if (fee.kind !== "CARTON_SURCHARGE" || fee.cartonSurchargePerCarton == null) return null;
  return CARTON_SURCHARGE_LABELS.feeDetail(
    formatMoney(fee.cartonSurchargePerCarton, currency),
    fee.cartons != null ? formatNumber(fee.cartons) : "?",
    fee.cartonSurchargeReason ?? null,
  );
}

function Figure({
  label,
  strong = false,
  notes,
  children,
}: {
  label: string;
  strong?: boolean;
  notes?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className={FACT_LABEL_CLASS}>{label}</dt>
      <dd className={cn(FACT_VALUE_CLASS, strong && "text-base font-semibold")}>{children}</dd>
      {notes}
    </div>
  );
}

/**
 * What the lines above add up to (4B-3): goods and fees before tax, the tax, the total. The BE's figures only: an amount it
 * does not send is left out, never shown as 0, and whoever may not see prices (warehouse, coordinator) gets no strip.
 * `netAmount` already holds the fees, so each fee is named under it rather than listed as one more amount to add.
 */
export function OrderTotals({
  order,
}: {
  order: Pick<
    Order,
    "totalAmount" | "netAmount" | "taxAmount" | "effectiveTotal" | "fees" | "currency"
  >;
}) {
  const { currency, fees } = order;
  if (order.totalAmount === null) return null;
  const closedOut = order.effectiveTotal !== null && order.effectiveTotal !== order.totalAmount;
  return (
    <dl className="flex flex-wrap items-start justify-end gap-x-10 gap-y-3 border-t border-(--table-line) px-4 py-3 text-right">
      {order.netAmount !== null && (
        <Figure
          label={fees.length > 0 ? L.netWithFees : L.net}
          notes={fees.map((fee, index) => {
            const label = L.feeKinds[fee.kind];
            const detail = surchargeDetail(fee, currency);
            return (
              <dd
                key={`${fee.kind}-${fee.sku ?? index}`}
                className="text-ink-secondary text-xs tabular-nums"
              >
                {L.including(
                  fee.sku ? L.feeOfSku(label, fee.sku) : label,
                  formatMoney(fee.amount, currency),
                )}
                {detail && <span className="text-ink-tertiary block">{detail}</span>}
              </dd>
            );
          })}
        >
          {formatMoney(order.netAmount, currency)}
        </Figure>
      )}
      {order.taxAmount !== null && (
        <Figure label={L.tax}>{formatMoney(order.taxAmount, currency)}</Figure>
      )}
      <Figure label={L.total} strong>
        {formatMoney(order.totalAmount, currency)}
      </Figure>
      {closedOut && order.effectiveTotal !== null && (
        <Figure label={L.effectiveTotal} strong>
          {formatMoney(order.effectiveTotal, currency)}
        </Figure>
      )}
    </dl>
  );
}
