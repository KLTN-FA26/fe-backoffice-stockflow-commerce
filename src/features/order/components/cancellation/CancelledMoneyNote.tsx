import { ORDER_CANCELLATION_FACT_LABELS as L } from "@/constants";
import { formatMoney } from "@/lib/format";
import { Notice } from "@/components/shared/Notice";

import { SectionLink } from "../SectionLink";

import type { Order } from "../../types";

/**
 * What was agreed about the money of a cancelled order, in one line above its installments: whoever reads the order for
 * its money opens on that tab, while the agreement itself is with the reason in "Trả hàng & huỷ".
 */
export function CancelledMoneyNote({
  order: { cancellation, currency },
}: {
  order: Pick<Order, "cancellation" | "currency">;
}) {
  if (!cancellation) return null;
  const facts = [
    [L.retained, cancellation.retainedAmount],
    [L.fee, cancellation.feeAmount],
  ] as const;
  const agreed = facts.flatMap(([label, amount]) =>
    amount === null ? [] : [`${label} ${formatMoney(amount, currency)}`],
  );
  return (
    <Notice tone="info">
      <p>
        {[L.title, ...agreed].join(" · ")}
        {". "}
        <SectionLink href="#cancellation">{L.open}</SectionLink>
      </p>
    </Notice>
  );
}
