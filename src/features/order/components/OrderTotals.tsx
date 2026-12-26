import { ORDER_FINANCE_LABELS } from "@/constants";
import { CARTON_SURCHARGE_LABELS } from "@/constants/labels-quote-pricing";
import { formatMoney, formatNumber } from "@/lib/format";
import { TotalsFigure, TotalsNote, TotalsStrip } from "@/components/shared/TotalsStrip";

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
    <TotalsStrip>
      {order.netAmount !== null && (
        <TotalsFigure
          label={fees.length > 0 ? L.netWithFees : L.net}
          notes={fees.map((fee, index) => {
            const label = L.feeKinds[fee.kind];
            const detail = surchargeDetail(fee, currency);
            return (
              <TotalsNote key={`${fee.kind}-${fee.sku ?? index}`}>
                {L.including(
                  fee.sku ? L.feeOfSku(label, fee.sku) : label,
                  formatMoney(fee.amount, currency),
                )}
                {detail && <span className="text-ink-tertiary block">{detail}</span>}
              </TotalsNote>
            );
          })}
        >
          {formatMoney(order.netAmount, currency)}
        </TotalsFigure>
      )}
      {order.taxAmount !== null && (
        <TotalsFigure label={L.tax}>{formatMoney(order.taxAmount, currency)}</TotalsFigure>
      )}
      <TotalsFigure label={L.total} strong>
        {formatMoney(order.totalAmount, currency)}
      </TotalsFigure>
      {closedOut && order.effectiveTotal !== null && (
        <TotalsFigure label={L.effectiveTotal} strong>
          {formatMoney(order.effectiveTotal, currency)}
        </TotalsFigure>
      )}
    </TotalsStrip>
  );
}
