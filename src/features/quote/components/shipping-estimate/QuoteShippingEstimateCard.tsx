"use client";

import { Truck } from "lucide-react";

import { QUOTE_SHIPPING_ESTIMATE_PERMISSIONS } from "@/constants/permissions";
import {
  QUOTE_SHIPPING_BUDGET_LABELS as B,
  QUOTE_SHIPPING_LABELS as L,
} from "@/constants/labels-quote-shipping";
import { QUOTE_API_STATUS } from "@/constants/statuses";
import { useCan } from "@/lib/auth";
import { useMyPermissions } from "@/lib/auth/me-permissions";
import { formatDateTime } from "@/lib/format/date";
import { isSalesOwnerError } from "@/lib/references/sales-owner-access";
import { toQuoteFormValues } from "@/features/quote/form-body";
import {
  budgetBlockerMessage,
  budgetRequest,
  shippingBudgetErrorMessage,
} from "@/features/quote/shipping-budget-request";
import {
  useEstimateShippingBudget,
  useQuoteShippingEstimates,
} from "@/features/quote/shipping-estimate-queries";
import { DetailSection } from "@/components/shared/DetailSection";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import { BudgetBatchTable } from "./BudgetBatchTable";
import { BudgetRunButton } from "./BudgetRunButton";
import { BudgetSummary } from "./BudgetSummary";
import { EstimateSkeleton } from "./EstimateSkeleton";
import { FeeDifferenceFacts } from "./FeeDifferenceFacts";
import { InternalBadge } from "./InternalBadge";
import { SentSnapshotList } from "./SentSnapshotList";
import { ShippingTotalsSummary } from "./ShippingTotalsSummary";

import type { Quote, QuoteShippingEstimates } from "@/features/quote/types";

const C = L.card;

/**
 * "Ngân sách vận chuyển" on the quote detail (HOP-DONG-API shipping-fee-2026-12-01 §3.3 Q4, §5.1): the newest budget of
 * the quote, the fee of the draft against it, and the snapshot taken at each send. Hidden, and nothing fetched, without
 * `sales-quote-shipping-estimates:READ` (UI-only; the BE re-checks). Staff only: the customer's quote carries none of it.
 * Another salesperson's customer (14 BR-25) reads the quote screens' sentence, with no retry.
 */
export function QuoteShippingEstimateCard({ quote }: { quote: Quote }) {
  const allowed = useCan(QUOTE_SHIPPING_ESTIMATE_PERMISSIONS.read);
  return allowed ? <EstimateCard quote={quote} /> : null;
}

function EstimateCard({ quote }: { quote: Quote }) {
  const query = useQuoteShippingEstimates(quote.id, true);
  const canRun = useCan(QUOTE_SHIPPING_ESTIMATE_PERMISSIONS.create); // UI-only — the BE re-checks it on Q3
  const permissionsLoaded = useMyPermissions().isSuccess;
  const freight = quote.freight;
  const draft = quote.status === QUOTE_API_STATUS.DRAFT;
  return (
    <DetailSection title={C.title} icon={Truck} actions={<InternalBadge />}>
      <div className="space-y-3">
        {canRun && draft && !quote.legacy && <RunOnSavedQuote quote={quote} />}
        {permissionsLoaded && !canRun && draft && !quote.legacy && (
          // Vòng kiểm 3 (S2): nút khoá kèm lý do thay vì biến mất
          <BudgetRunButton disabled pending={false} blocker={B.noPermission} onClick={() => {}} />
        )}
        {freight && !freight.matchesOffer && draft && (
          <Notice tone="warning">{B.savedStale}</Notice>
        )}
        {draft && freight && (
          <FeeDifferenceFacts
            feeLabel={C.currentFee}
            fee={freight.fee}
            budget={freight.budget}
            difference={freight.difference}
            differencePercent={freight.differencePercent}
          />
        )}
        {query.isPending ? (
          <EstimateSkeleton />
        ) : query.isError && isSalesOwnerError(query.error) ? (
          <Notice tone="danger">{shippingBudgetErrorMessage(query.error)}</Notice>
        ) : query.isError ? (
          <Notice tone="danger">
            <span>
              {C.failed}{" "}
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={() => void query.refetch()}
              >
                {L.retry}
              </Button>
            </span>
          </Notice>
        ) : (
          <EstimateBody data={query.data} />
        )}
      </div>
    </DetailSection>
  );
}

/**
 * "Ước tính ngân sách" on a saved draft: a quote saved straight from the create form has no stored estimate (a run is kept
 * only with a `quoteId`), and a send needs one matching the offer (§1.8, 409 QUOTE_SHIPPING_ESTIMATE_STALE). Runs on the
 * draft's own address, warehouse, lines and batches — exactly what the send fingerprints. Only a DRAFT.
 */
function RunOnSavedQuote({ quote }: { quote: Quote }) {
  const estimate = useEstimateShippingBudget();
  const request = budgetRequest(toQuoteFormValues(quote), {
    quoteId: quote.id,
    customerId: quote.customerId,
  });
  return (
    <div className="space-y-2">
      <BudgetRunButton
        disabled={!request.input}
        pending={estimate.isPending}
        blocker={budgetBlockerMessage(request) ?? C.runHint}
        onClick={() => request.input && estimate.mutate(request.input)}
      />
      {estimate.isError && (
        <Notice tone="danger" live>
          {shippingBudgetErrorMessage(estimate.error)}
        </Notice>
      )}
    </div>
  );
}

function EstimateBody({ data }: { data: QuoteShippingEstimates }) {
  const latest = data.latestBudget;
  if (!latest && data.sent.length === 0)
    return <p className="text-ink-tertiary text-[0.8125rem]">{C.empty}</p>;
  return (
    <>
      {latest && (
        <section aria-label={C.latest} className="space-y-2">
          <h3 className="text-ink-primary text-xs font-semibold">{C.latest}</h3>
          <p className="text-ink-tertiary text-xs">
            {B.computed(formatDateTime(latest.computedAt), latest.computedByName ?? "—")}
            {" · "}
            {C.batches(latest.batches.length)}
          </p>
          <ShippingTotalsSummary totals={latest.totals} />
          <BudgetSummary figures={latest} />
          <BudgetBatchTable batches={latest.batches} />
        </section>
      )}
      <SentSnapshotList sent={data.sent} />
    </>
  );
}
