"use client";

import { COST_SHEET_STATE_LABELS } from "@/constants/labels-quote-costing";
import { COST_SHEET_STATE_TONES, PRICING_REQUEST_STATUS_TONES } from "@/constants/quote-costing";
import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { PRICING_REQUEST_STATUS_LABELS } from "@/constants/labels-pricing-request";
import { COST_SHEET_LABELS } from "@/constants/labels-cost-sheet";
import { ToneDot } from "@/components/shared/column-helpers";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";
import type { PricingRequestStatus } from "@/constants/quote-costing";
import type { CostSheetState } from "../types";

export const COST_SHEET_COPY: LoadErrorCopy = {
  pageTitle: COST_SHEET_LABELS.pageTitle,
  notFoundTitle: COST_SHEET_LABELS.notFoundTitle,
  notFoundDescription: COST_SHEET_LABELS.notFoundDescription,
  forbiddenDescription: COST_SHEET_LABELS.forbiddenDescription,
  noReadDescription: COST_SHEET_LABELS.noReadDescription,
};

export const COSTING_COPY: LoadErrorCopy = {
  pageTitle: COSTING_LABELS.pageTitle,
  notFoundTitle: COSTING_LABELS.notFoundTitle,
  notFoundDescription: COSTING_LABELS.notFoundDescription,
  forbiddenDescription: COSTING_LABELS.forbiddenDescription,
  noReadDescription: COSTING_LABELS.noReadDescription,
};

export const MONO = "font-[family-name:var(--font-mono)]";
export const NOTE = "text-ink-tertiary text-xs";
export const DASH = "—";

/** Document statuses render as a dot and a label, the same look as `StatusDot` on orders and quotes. */
export function CostSheetStateTag({ state }: { state: CostSheetState }) {
  return <ToneDot tone={COST_SHEET_STATE_TONES[state]} label={COST_SHEET_STATE_LABELS[state]} />;
}

export function PricingRequestStatusTag({ status }: { status: PricingRequestStatus }) {
  return (
    <ToneDot
      tone={PRICING_REQUEST_STATUS_TONES[status]}
      label={PRICING_REQUEST_STATUS_LABELS[status]}
    />
  );
}
