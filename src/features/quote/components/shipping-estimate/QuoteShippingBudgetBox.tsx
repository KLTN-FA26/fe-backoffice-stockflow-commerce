"use client";

import { Truck } from "lucide-react";

import { QUOTE_SHIPPING_ESTIMATE_PERMISSIONS } from "@/constants/permissions";
import {
  QUOTE_SHIPPING_BUDGET_LABELS as B,
  QUOTE_SHIPPING_LABELS as L,
} from "@/constants/labels-quote-shipping";
import { DISTANCE_FEE_LABELS } from "@/constants/labels-quote-pricing";
import { useCan } from "@/lib/auth";
import { useMyPermissions } from "@/lib/auth/me-permissions";
import { formatDateTime } from "@/lib/format/date";
import { shippingBudgetErrorMessage } from "@/features/quote/shipping-budget-request";
import { Card } from "@/components/shared/Card";
import { Notice } from "@/components/shared/Notice";

import { DistanceFeePanel } from "../pricing/DistanceFeePanel";

import { BudgetBatchTable } from "./BudgetBatchTable";
import { BudgetRunButton } from "./BudgetRunButton";
import { BudgetSummary } from "./BudgetSummary";
import { InternalBadge } from "./InternalBadge";
import { ShippingTotalsSummary } from "./ShippingTotalsSummary";
import { SurchargeEditor } from "./SurchargeEditor";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";
import type { QuoteShippingBudgetState } from "./useQuoteShippingBudget";

/**
 * "Phí vận chuyển" of the quote form (VC-1 … VC-5, HOP-DONG-API shipping-fee-2026-12-01 §5.1): "Ước tính ngân sách" plans
 * every delivery batch and prices it (from the rental catalogue, the source shown per batch), then the
 * budget with its contingency — internal, for profit / loss only — and the fee by distance band × m³ the per-carton
 * suggestions come from (flow audit round 2 B2, B3); Sales set the surcharges, the fee follows. The estimate
 * part needs `sales-quote-shipping-estimates:CREATE` (UI-only — Backend phải re-check); the surcharges are part of the
 * quote and stay editable without it. A result that no longer describes the form is marked stale, not hidden. Internal:
 * the customer only ever sees the one fee line.
 */
export function QuoteShippingBudgetBox({
  form,
  budget,
}: {
  form: UseFormReturn<QuoteFormValues>;
  budget: QuoteShippingBudgetState;
}) {
  const canEstimate = useCan(QUOTE_SHIPPING_ESTIMATE_PERMISSIONS.create);
  // Chỉ nói "thiếu quyền" khi quyền đã tải xong — không nháy nút khoá trong lúc đang tải
  const permissionsLoaded = useMyPermissions().isSuccess;
  const result = budget.result;
  return (
    <Card className="space-y-3">
      <section aria-labelledby="quote-shipping-budget-title" className="space-y-3">
        <h2
          id="quote-shipping-budget-title"
          className="text-ink-primary flex items-center gap-2 text-sm font-semibold"
        >
          <Truck className="size-3.5" aria-hidden="true" /> {L.title}
          <InternalBadge />
        </h2>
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
                <h3 className="text-ink-secondary border-t border-(--table-line) pt-2 text-xs font-semibold">
                  {DISTANCE_FEE_LABELS.internalBudget}
                </h3>
                <ShippingTotalsSummary totals={result.totals} />
                <BudgetSummary figures={result} />
                <BudgetBatchTable batches={result.batches} />
              </div>
            )}
          </>
        )}
        <SurchargeEditor
          form={form}
          budget={budget.current ? result : null}
          onUseSuggestions={budget.applySuggestions}
        />
      </section>
    </Card>
  );
}
