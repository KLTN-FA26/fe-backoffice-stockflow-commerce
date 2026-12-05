"use client";

import { QUOTE_SHIPPING_ESTIMATE_PERMISSIONS } from "@/constants/permissions";
import {
  QUOTE_SHIPPING_BUDGET_LABELS as B,
  QUOTE_SHIPPING_LABELS as L,
} from "@/constants/labels-quote-shipping";
import { useCan } from "@/lib/auth";
import { useMyPermissions } from "@/lib/auth/me-permissions";
import { formatDateTime } from "@/lib/format/date";
import { shippingBudgetErrorMessage } from "@/features/quote/shipping-budget-request";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { Notice } from "@/components/shared/Notice";

import { DistanceFeePanel } from "../pricing/DistanceFeePanel";

import { BudgetRunButton } from "./BudgetRunButton";
import { InternalBadge } from "./InternalBadge";
import { ShippingTotalsSummary } from "./ShippingTotalsSummary";
import { SurchargeEditor } from "./SurchargeEditor";

import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";
import type { QuoteShippingBudgetState } from "./useQuoteShippingBudget";

/**
 * "Phí vận chuyển" of the quote form (VC-1, VC-3, HOP-DONG-API shipping-fee-2026-12-01 §5.1): "Ước tính ngân sách" prices
 * the offer by distance band × m³ and shares that fee over the lines as per-carton suggestions (flow audit round 2 B2,
 * B3); Sales set the surcharges, the fee follows. No vehicles are planned or priced for a quote any more (owner decision
 * 2026-12-05: the vehicle budget, its batches and its difference from the fee are gone). The estimate
 * part needs `sales-quote-shipping-estimates:CREATE` (UI-only — Backend phải re-check); the surcharges are part of the
 * quote and stay editable without it. A result that no longer describes the form is marked stale, not hidden. Internal:
 * the customer only ever sees the one fee line.
 */
export function QuoteShippingBudgetBox({
  form,
  budget,
  step,
  progress,
}: {
  form: UseFormReturn<QuoteFormValues>;
  budget: QuoteShippingBudgetState;
  step?: number;
  progress?: ReactNode;
}) {
  const canEstimate = useCan(QUOTE_SHIPPING_ESTIMATE_PERMISSIONS.create);
  // Chỉ nói "thiếu quyền" khi quyền đã tải xong — không nháy nút khoá trong lúc đang tải
  const permissionsLoaded = useMyPermissions().isSuccess;
  const result = budget.result;
  return (
    <DetailPanel title={L.title} step={step} progress={progress} actions={<InternalBadge />}>
      <div className="space-y-3">
        {permissionsLoaded && !canEstimate && (
          // Vòng kiểm 3 (S2): không giấu nút — khoá và nói vì sao, ai cấp quyền
          <BudgetRunButton disabled pending={false} blocker={B.noPermission} onClick={() => {}} />
        )}
        {canEstimate && (
          <>
            <BudgetRunButton
              pending={budget.pending}
              disabled={!budget.request.input}
              blocker={budget.blocker}
              onClick={budget.run}
            />
            {budget.error && (
              <Notice tone="danger" live>
                {shippingBudgetErrorMessage(budget.error)}
              </Notice>
            )}
            {budget.savedStale && <Notice tone="warning">{B.savedStale}</Notice>}
            {result && (
              <div className="space-y-2">
                {!budget.current && (
                  <Notice tone="warning" live>
                    {B.stale}
                  </Notice>
                )}
                <p className="text-ink-secondary text-xs">
                  {B.computed(formatDateTime(result.computedAt), result.computedByName ?? "—")}
                </p>
                <DistanceFeePanel
                  fee={result.distanceShippingFee}
                  bandCode={budget.bandCode}
                  pending={budget.pending}
                  onChooseBand={budget.chooseBand}
                />
                <ShippingTotalsSummary totals={result.totals} />
              </div>
            )}
          </>
        )}
        <SurchargeEditor
          form={form}
          budget={budget.current ? result : null}
          onUseSuggestions={budget.applySuggestions}
        />
      </div>
    </DetailPanel>
  );
}
