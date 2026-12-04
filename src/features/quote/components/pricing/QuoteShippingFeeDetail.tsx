"use client";

import { Route } from "lucide-react";

import { SHIPPING_FEE_DETAIL_LABELS as S } from "@/constants/labels-quote-pricing";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { shippingFeeDiffers } from "@/features/quote/pricing-selectors";
import { DetailSection } from "@/components/shared/DetailSection";

import { MONO } from "../copy";

import { DistanceFeeBreakdown } from "./DistanceFeeBreakdown";

import type { Quote } from "@/features/quote/types";

/**
 * Quote detail — the shipping fee by distance behind the SHIPPING_FEE line (pricing plan 2026-12-03 §2, Q3): once sent,
 * the one kept at the send (what the customer reads); on a draft, the newest run. Never the vehicle budget. Nothing on a
 * quote without one (legacy, or not estimated yet). Pricing round 2 item 11: per batch the fee computed beside what the
 * trip charges (`chargedFee`), and the rounding difference (`shippingFee − distanceFee`: the per-carton surcharges are
 * rounded up, so the customer never pays less than the fee computed).
 */
export function QuoteShippingFeeDetail({ quote }: { quote: Quote }) {
  const detail = quote.shippingFeeDetail;
  if (!detail) return null;
  return (
    <DetailSection title={S.title} icon={Route}>
      <div className="space-y-2">
        <p className="text-ink-secondary text-xs">
          {detail.sent ? S.sent(detail.revision) : S.draft}
          {detail.computedAt && ` · ${S.computed(formatDateTime(detail.computedAt))}`}
        </p>
        <DistanceFeeBreakdown fee={{ ...detail, total: detail.distanceFee }} />
        {detail.shippingFee != null && (
          <p className="text-ink-secondary flex justify-between gap-4 text-[0.8125rem]">
            <span>{S.charged}</span>
            <span className={MONO}>{formatMoney(detail.shippingFee, "VND")}</span>
          </p>
        )}
        {detail.roundingDifference != null && (
          <div className="text-ink-secondary text-[0.8125rem]">
            <p className="flex justify-between gap-4">
              <span>{S.rounding}</span>
              <span className={MONO}>{formatMoney(detail.roundingDifference, "VND")}</span>
            </p>
            <p className="text-ink-tertiary text-xs">{S.roundingHint}</p>
          </div>
        )}
        {detail.roundingDifference == null && shippingFeeDiffers(detail) && (
          <p className="text-ink-tertiary text-xs">{S.differs}</p>
        )}
      </div>
    </DetailSection>
  );
}
