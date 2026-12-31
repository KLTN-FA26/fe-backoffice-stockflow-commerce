"use client";

import { ADMIN_ROUTES, ORDER_PERMISSIONS, QUOTE_PERMISSIONS } from "@/constants";
import { REQUOTE_LABELS } from "@/constants/labels-requote";

import { useCan } from "@/lib/auth/components/Can";
import { useOrderNumber } from "@/lib/references/requote";

import { useQuote } from "@/features/quote/queries";

import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { DocumentRow } from "@/components/shared/DocumentSheet";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";

import type { Quote } from "@/features/quote/types";

/**
 * B3.1 (BE `Quotes.RequotedFromView`): "Báo giá lại từ <số>" linking back to the source. The view carries only ids, so
 * the number is read from the source (`GET /quotes/{id}`, or `GET /orders/{id}` with `sales-orders:READ`); until then, or
 * without that right, the fact names the kind of source.
 */
export function RequotedFromRow({ from }: { from: NonNullable<Quote["requotedFrom"]> }) {
  const canReadOrder = useCan(ORDER_PERMISSIONS.read);
  const source = useQuote(from.quoteId);
  const order = useOrderNumber(from.orderId, canReadOrder);
  const target = from.quoteId
    ? {
        permission: QUOTE_PERMISSIONS.viewPage,
        href: ADMIN_ROUTES.quotes.detail(from.quoteId),
        label: source.data?.quoteNumber ?? REQUOTE_LABELS.sourceQuote,
      }
    : from.orderId
      ? {
          permission: ORDER_PERMISSIONS.viewPage,
          href: ADMIN_ROUTES.orders.detail(from.orderId),
          label: order.data ?? REQUOTE_LABELS.sourceOrder,
        }
      : null;
  if (!target) return null;
  return (
    <DocumentRow label={REQUOTE_LABELS.fact}>
      <PermittedLink
        permission={target.permission}
        href={target.href}
        className="text-accent-text hover:underline"
      >
        <span className={FACT_CODE_CLASS}>{target.label}</span>
      </PermittedLink>
    </DocumentRow>
  );
}
