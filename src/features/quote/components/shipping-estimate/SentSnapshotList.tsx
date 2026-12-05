import { QUOTE_SHIPPING_LABELS } from "@/constants/labels-quote-shipping";
import { formatDateTime } from "@/lib/format/date";

import { ShippingFeeFact } from "./ShippingFeeFact";
import { ShippingTotalsSummary } from "./ShippingTotalsSummary";

import type { QuoteShippingSnapshot } from "@/features/quote/types";

const C = QUOTE_SHIPPING_LABELS.card;
const BLOCK = "space-y-2 border-t border-(--table-line) pt-3 first:border-t-0 first:pt-0";

/** What each send recorded, newest first (HOP-DONG-API shipping-fee-2026-12-01 §1.8, append-only): goods and fee sent. */
export function SentSnapshotList({ sent }: { sent: readonly QuoteShippingSnapshot[] }) {
  if (sent.length === 0) return null;
  return (
    <section aria-label={C.sentTitle} className="space-y-2">
      <h3 className="text-ink-primary text-xs font-semibold">{C.sentTitle}</h3>
      <ul className="space-y-3">
        {sent.map((snapshot) => (
          <li key={`${snapshot.revision}-${snapshot.sentAt}`} className={BLOCK}>
            <p className="text-ink-secondary text-xs">
              {C.sent(
                snapshot.revision,
                formatDateTime(snapshot.sentAt),
                snapshot.sentByName ?? "—",
              )}
              {" · "}
              {C.batches(snapshot.plannedDeliveryBatches)}
            </p>
            {snapshot.totals && <ShippingTotalsSummary totals={snapshot.totals} />}
            <ShippingFeeFact feeLabel={C.sentFee} fee={snapshot.shippingFee} />
          </li>
        ))}
      </ul>
    </section>
  );
}
