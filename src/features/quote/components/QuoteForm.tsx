"use client";

import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, QUOTE_PERMISSIONS } from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { useCan } from "@/lib/auth";
import { batchPlanRows } from "@/features/quote/delivery-selectors";

import { SectionProgress } from "@/components/shared/SectionProgress";
import { FormErrorNotice } from "@/components/shared/FormErrorNotice";

import { MergeAskNotices } from "./amendment/MergeAskNotices";
import { supplementEditorProps } from "./amendment/supplement-editor";
import { useSupplementLines } from "./amendment/useSupplementLines";
import { QuoteBatchAmounts } from "./detail/QuoteBatchAmounts";
import { RevisionNotice } from "./detail/QuoteNotices";
import { QuoteRebaseNotice } from "./detail/QuoteRebaseNotice";
import { QuoteFeesEditor } from "./form/QuoteFeesEditor";
import { QuoteFormBar } from "./form/QuoteFormBar";
import { QuoteGeneralFields, QuoteTermsField } from "./form/QuoteGeneralFields";
import { QuoteLinesEditor } from "./form/QuoteLinesEditor";
import { QuoteStaleNotice } from "./form/QuoteStaleNotice";
import { QuoteSummaryPanel, useLineVerdicts } from "./form/QuoteSummaryPanel";
import { useDraftPriceCheck } from "./form/useLinePriceCheck";
import { useQuoteForm } from "./form/useQuoteForm";
import { useQuoteSectionProgress } from "./form/useQuoteSectionProgress";

import type { Quote } from "@/features/quote/types";

/**
 * Sửa báo giá nháp (GIAO-DIEN §1.2; HOP-DONG-API 2026-12-18 §6.2): khách, dòng, số thùng, địa chỉ và đợt giao là của yêu
 * cầu giá đã có giá vốn (chỉ đọc); Sale nhập giá một thùng, phụ phí, phí khuôn, hiệu lực và điều khoản. Không có kho dự kiến
 * xuất, không có phí vận chuyển (chủ dự án 18/12/2026). Lưu / Lưu và gửi ở thanh dưới dính. Giá cuối cùng do BE tính.
 */
export function QuoteForm({ quote }: { quote: Quote }) {
  const router = useRouter();
  const canSend = useCan(QUOTE_PERMISSIONS.update);
  const q = useQuoteForm({ quote });
  const { form } = q;
  const unitsOf = new Map(quote.lines.map((line) => [line.sku, line.unitsPerCarton ?? null]));
  const unitsPerCartonOf = (sku: string) => unitsOf.get(sku) ?? null;
  // ADR-0021: one price check of the whole draft, shared by the lines, the summary and the send button.
  const priceCheck = useDraftPriceCheck(form, quote);
  const rows = useLineVerdicts(form, priceCheck, quote);
  // A break below its floor, or a plate fee below the plate floor at the last save (BE `QuoteService.send`).
  const needsApproval =
    rows.some((row) => row.verdict === "needsApproval") ||
    (quote.priceCheck?.plateFees ?? []).some((fee) => fee.needsApproval);
  const locked = q.pending || q.stale || !!q.owner.blockedReason;
  // Flow audit 2026-12-03 §6.3: báo giá bổ sung — vai trò từng dòng, bỏ / giữ lại dòng đơn.
  const supplement = useSupplementLines({ form, quote, unitsPerCartonOf });
  const progress = useQuoteSectionProgress(form);
  const hasBatchPlan = batchPlanRows(quote).length > 0;

  return (
    <div className="surface-soft surface-compact content-max">
      <h1 className="sr-only">{`Sửa báo giá ${quote.quoteNumber}`}</h1>
      <form onSubmit={(event) => void q.submit(event)} noValidate className="space-y-6 pb-24">
        <RevisionNotice quote={quote} />
        <QuoteRebaseNotice quote={quote} />
        <MergeAskNotices quote={quote} />
        {q.stale && <QuoteStaleNotice onReload={q.reload} />}
        <FormErrorNotice message={q.formError} />
        {/* A second column only where the line table keeps its width beside it: measured on the form, so a folded menu
            counts too. */}
        <div className="@container/quote">
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 @min-[88rem]/quote:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="min-w-0 space-y-6">
              <QuoteGeneralFields
                form={form}
                quote={quote}
                progress={<SectionProgress missing={progress.general} />}
              />
              <QuoteLinesEditor
                form={form}
                lines={q.lines}
                quote={quote}
                supplement={supplementEditorProps(supplement)}
                progress={<SectionProgress missing={progress.lines} />}
                priceCheck={priceCheck}
              />
              <QuoteFeesEditor form={form} quote={quote} step={3} />
              <QuoteBatchAmounts quote={quote} step={4} />
              {/* Steps stay 1, 2, 3, 4…: without the batch section the terms are step 4, not 5. */}
              <QuoteTermsField form={form} step={hasBatchPlan ? 5 : 4} />
            </div>
            {/* In one column the summary leads the form as two titled panels (no orphan cards after the last step). */}
            <aside
              aria-label={QUOTE_FORM_LABELS.summary.region}
              className="order-first @min-[88rem]/quote:sticky @min-[88rem]/quote:top-0 @min-[88rem]/quote:order-none"
            >
              <QuoteSummaryPanel quote={quote} rows={rows} />
            </aside>
          </div>
        </div>
        <QuoteFormBar
          editing
          dirty={form.formState.isDirty}
          canSend={canSend}
          locked={locked}
          pending={q.pending}
          needsApproval={needsApproval}
          owner={q.owner}
          onDiscard={() => router.push(ADMIN_ROUTES.quotes.detail(quote.id))}
          onSubmitAndSend={() => void q.submitAndSend()}
        />
      </form>
    </div>
  );
}
