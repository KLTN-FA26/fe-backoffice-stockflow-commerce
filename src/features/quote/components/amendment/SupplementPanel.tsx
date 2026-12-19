"use client";

import { FileDiff } from "lucide-react";
import Link from "next/link";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { QUOTE_SUPPLEMENT_LABELS as L } from "@/constants/labels-quote-amendment";

import { formatDateTime } from "@/lib/format/date";

import { supplementSummary } from "@/features/quote/supplement-selectors";

import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { DetailSection } from "@/components/shared/DetailSection";

import { MONO } from "../copy";
import { BeforeAfter, supplementMoney, SupplementRowsTable } from "./SupplementRowsTable";

import type { Quote } from "@/features/quote/types";

function Totals({ summary }: { summary: NonNullable<ReturnType<typeof supplementSummary>> }) {
  // A shipping fee only on an order agreed before 18/12/2026 (owner: no shipping fee line any more), read only.
  const items = [
    [L.orderTotal, summary.orderTotalBefore, summary.orderTotalAfter],
    ...(summary.shippingFeeBefore != null || summary.shippingFeeAfter != null
      ? ([[L.shippingFee, summary.shippingFeeBefore, summary.shippingFeeAfter]] as const)
      : []),
  ] as const;
  return (
    <dl className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
      {items.map(([label, before, after]) => (
        <div key={label} className="flex justify-between gap-3">
          <dt className="text-ink-secondary">{label}</dt>
          <dd>
            <BeforeAfter role="CHANGE" before={before} after={after} format={supplementMoney} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Báo giá gốc: các báo giá bổ sung đã áp vào đơn (BE `supplement.amendments`). */
function AmendmentList({ quote }: { quote: Quote }) {
  const amendments = quote.supplement?.amendments ?? [];
  if (amendments.length === 0) return null;
  return (
    <DetailSection title={L.amendmentsTitle} icon={FileDiff}>
      <ul className="space-y-1 text-sm">
        {amendments.map((item) => (
          <li key={item.supplementQuoteId} className="flex flex-wrap justify-between gap-2">
            <Link
              href={ADMIN_ROUTES.quotes.detail(item.supplementQuoteId)}
              className={`text-accent-text hover:underline ${MONO}`}
            >
              {L.amendmentRow(item.quoteNumber, item.contractRevision)}
            </Link>
            <span className="text-ink-secondary">
              <BeforeAfter
                role="CHANGE"
                before={item.totalBefore}
                after={item.totalAfter}
                format={supplementMoney}
              />
              {item.appliedAt && ` · ${formatDateTime(item.appliedAt)}`}
            </span>
          </li>
        ))}
      </ul>
    </DetailSection>
  );
}

/**
 * Báo giá bổ sung (flow audit 2026-12-03 §6): mọi dòng đơn với vai trò (giữ / đổi trước → sau / thêm / bỏ gạch ngang) và
 * tổng đơn, phí vận chuyển trước → sau. Trên báo giá gốc: các báo giá bổ sung đã áp vào đơn.
 */
export function SupplementPanel({ quote }: { quote: Quote }) {
  const summary = supplementSummary(quote);
  if (!summary) return <AmendmentList quote={quote} />;
  return (
    <DetailSection title={L.panelTitle(summary.baseQuoteNumber)} icon={FileDiff}>
      <p className="text-ink-secondary mb-3 text-sm">
        {summary.baseQuoteId && summary.baseQuoteNumber ? (
          <Link
            href={ADMIN_ROUTES.quotes.detail(summary.baseQuoteId)}
            className={`text-accent-text mr-1 hover:underline ${MONO}`}
          >
            {L.baseOf(summary.baseQuoteNumber)}
          </Link>
        ) : null}
        {summary.amendsOrderId && summary.amendsOrderNumber && (
          <PermittedLink
            permission={ORDER_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.orders.detail(summary.amendsOrderId)}
            className="text-accent-text mr-1 hover:underline"
          >
            {L.amendsOrder(summary.amendsOrderNumber)}
          </PermittedLink>
        )}
        {L.panelHint}
      </p>
      <SupplementRowsTable rows={summary.rows} />
      <Totals summary={summary} />
    </DetailSection>
  );
}
