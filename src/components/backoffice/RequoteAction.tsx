"use client";

import { CopyPlus } from "lucide-react";

import { ADMIN_ROUTES, PRICING_REQUEST_PERMISSIONS } from "@/constants";
import { REQUOTE_LABELS as L } from "@/constants/labels-requote";

import { useCan } from "@/lib/auth/components/Can";

import { ActionTrigger } from "@/components/shared/ObjectActions";

import type { RequoteSource } from "@/lib/references/requote";

/**
 * "Báo giá lại" on an accepted / converted quote and on an order not cancelled. Since the costing round (HOP-DONG-API §2,
 * 18/12) a repeat order is priced again from scratch: the coordinator picks producer and warehouse and accounting costs
 * it, so the action opens a pricing request prefilled from the source (`GET /pricing-requests/prefill`) instead of
 * drawing a quote at the last price. `sourceNumber` / `customerId` / `errorMessage` are kept so the callers stay as
 * they are. UI-only gating: Backend phải re-check (`sales-pricing-requests:CREATE`).
 */
export function RequoteAction({
  source,
}: {
  source: RequoteSource;
  sourceNumber?: string;
  customerId?: string | null;
  errorMessage?: (error: unknown) => string;
}) {
  const canCreate = useCan(PRICING_REQUEST_PERMISSIONS.create);
  if (!canCreate) return null;
  const href = ADMIN_ROUTES.pricingRequests.create(
    source.kind === "quote" ? { fromQuoteId: source.quoteId } : { fromOrderId: source.orderId },
  );
  return <ActionTrigger icon={CopyPlus} label={L.action} href={href} />;
}
