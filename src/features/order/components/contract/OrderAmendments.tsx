import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { QUOTE_SUPPLEMENT_LABELS as L } from "@/constants/labels-quote-amendment";

import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { DetailPanel } from "@/components/shared/DetailPanel";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";

import type { Order } from "../../types";

/**
 * The supplementary quotes that have changed the order (flow audit 2026-12-03 §6): number, contract version, total before
 * → after. An order nobody has changed has no such panel; drawing up a new one is in the header's menu.
 */
export function OrderAmendments({ order }: { order: Pick<Order, "amendments" | "currency"> }) {
  const amendments = order.amendments ?? [];
  if (amendments.length === 0) return null;
  const money = (value: number) => formatMoney(value, order.currency);
  return (
    <DetailPanel title={L.amendmentsTitle} count={amendments.length} flush>
      <ul className="divide-y divide-(--table-line) text-[0.8125rem]">
        {amendments.map((item) => (
          <li
            key={item.supplementQuoteId}
            className="text-ink-secondary flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5"
          >
            <Link
              href={ADMIN_ROUTES.quotes.detail(item.supplementQuoteId)}
              className={`text-accent-text hover:underline ${FACT_CODE_CLASS}`}
            >
              {L.amendmentRow(item.supplementNumber, item.contractRevision)}
            </Link>
            <span className="tabular-nums">
              {/* BE omits the totals for a reader without payment-installments:READ: no "before → after" then. */}
              {item.totalBefore != null && item.totalAfter != null && (
                <>
                  {money(item.totalBefore)} {L.arrow} {money(item.totalAfter)}
                  {item.appliedAt && " · "}
                </>
              )}
              {item.appliedAt && formatDateTime(item.appliedAt)}
            </span>
          </li>
        ))}
      </ul>
    </DetailPanel>
  );
}
