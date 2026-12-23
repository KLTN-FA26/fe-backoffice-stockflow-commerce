"use client";

import Link from "next/link";

import { ADMIN_ROUTES, PLATE_PRICE_PERMISSIONS, PLATE_SET_PERMISSIONS } from "@/constants";
import { QUOTE_FORM_PRICING_LABELS as PL } from "@/constants/labels-quote-form-pricing";
import { useCan } from "@/lib/auth/components/Can";
import { notReadyPlateFees } from "@/features/quote/selectors";
import { DETAIL_ACTION_CLASS } from "@/components/shared/DetailSection";
import { Button } from "@/components/ui/button";

import type { Quote } from "@/features/quote/types";

/**
 * Where a draft's plate fee that cannot be decided is settled, for whoever may open it: a missing price in the plate price
 * list (`sales-plate-prices`), anything else on the plate set (`production-plate-sets`) - the SKU's own when only one waits.
 */
export function usePlateFeeFixLink(quote: Quote) {
  const canOpenPrices = useCan(PLATE_PRICE_PERMISSIONS.viewPage);
  const canOpenPlateSets = useCan(PLATE_SET_PERMISSIONS.viewPage);
  if (quote.status !== "DRAFT") return null;
  const waiting = notReadyPlateFees(quote.priceCheck);
  if (waiting.length === 0) return null;
  if (waiting.every((fee) => fee.reason === "PLATE_COST_MISSING"))
    return canOpenPrices ? (
      <FixLink href={ADMIN_ROUTES.platePrices} label={PL.send.openPlatePrices} />
    ) : null;
  if (!canOpenPlateSets) return null;
  const [sku, ...others] = new Set(waiting.map((fee) => fee.sku));
  const href =
    sku && others.length === 0 ? ADMIN_ROUTES.plateSets.ofSku(sku) : ADMIN_ROUTES.plateSets.list;
  return <FixLink href={href} label={PL.send.openPlateSet} />;
}

function FixLink({ href, label }: { href: string; label: string }) {
  return (
    <Button
      asChild
      size="sm"
      variant="outline"
      className={`${DETAIL_ACTION_CLASS.outline} w-auto shrink-0 gap-1.5`}
    >
      <Link href={href}>{label}</Link>
    </Button>
  );
}
