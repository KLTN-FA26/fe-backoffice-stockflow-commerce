"use client";

import { FileSignature } from "lucide-react";
import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { QUOTE_DOCUMENT_LABELS } from "@/constants/labels-quote-document";

import { supplementRefusal } from "@/lib/domain/quote-supplement";
import { formatMoney } from "@/lib/format/money";

import { NoticeStrip, NoticeStripActions } from "@/components/shared/NoticeStrip";
import { Button } from "@/components/ui/button";

import { MONO } from "../copy";
import { LINK_BUTTON, PRIMARY_LINK_BUTTON } from "./strip-parts";

import type { Quote } from "@/features/quote/types";

const D = QUOTE_DOCUMENT_LABELS.converted;

/**
 * What became of the quote: its order, and the contract as the one next step while the order still waits for it. The
 * order's total is the quote's, right below on the sheet, so it is said only once a supplementary quote has moved it.
 */
export function ConvertedOrderStrip({
  order,
  accepted,
}: {
  order: NonNullable<Quote["convertedOrder"]>;
  /** The total the customer accepted on this quote. */
  accepted: number | null;
}) {
  // An order that still takes a supplementary quote is one whose contract is not signed yet.
  const past = supplementRefusal({ orderStatus: order.status });
  const next = past === null ? D.contractNext : past === "ORDER_CANCELLED" ? D.cancelled : null;
  return (
    <NoticeStrip
      tone={past === "ORDER_CANCELLED" ? "info" : "positive"}
      action={
        <NoticeStripActions>
          <Button asChild size="sm" variant="outline" className={LINK_BUTTON}>
            <Link href={ADMIN_ROUTES.orders.detail(order.orderId)}>{D.openOrder}</Link>
          </Button>
          <Button
            asChild
            size="sm"
            variant={past ? "outline" : "default"}
            className={past ? LINK_BUTTON : PRIMARY_LINK_BUTTON}
          >
            <Link href={ADMIN_ROUTES.orders.contract(order.orderId)}>
              <FileSignature className="size-3.5" aria-hidden="true" /> {D.contract}
            </Link>
          </Button>
        </NoticeStripActions>
      }
    >
      {D.made} <span className={MONO}>{order.orderNumber}</span>.
      {accepted !== null && accepted !== order.total && (
        <> {D.totalNow(formatMoney(order.total, "VND"))}</>
      )}
      {next && <> {next}</>}
    </NoticeStrip>
  );
}
