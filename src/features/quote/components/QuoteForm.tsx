"use client";

import { useRouter } from "next/navigation";
import { useWatch } from "react-hook-form";

import { ADMIN_ROUTES, QUOTE_PERMISSIONS } from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { useCan } from "@/lib/auth";

import { useCustomerSkus } from "@/features/quote/queries";
import { plannedBatchesOf } from "@/features/quote/shipping-estimate-rules";
import { useQuoteFromRequest } from "@/features/quote/source-request";

import { SectionProgress } from "@/components/shared/SectionProgress";
import { FormErrorNotice } from "@/components/shared/FormErrorNotice";

import { MergeAskNotices } from "./amendment/MergeAskNotices";
import { supplementEditorProps } from "./amendment/supplement-editor";
import { useSupplementLines } from "./amendment/useSupplementLines";
import { RevisionNotice } from "./detail/QuoteNotices";
import { QuoteFormBar } from "./form/QuoteFormBar";
import { QuoteGeneralFields, QuoteTermsField } from "./form/QuoteGeneralFields";
import { QuoteLinesEditor } from "./form/QuoteLinesEditor";
import { QuoteStaleNotice } from "./form/QuoteStaleNotice";
import { QuoteSummaryPanel, useLineVerdicts } from "./form/QuoteSummaryPanel";
import { useDraftPriceCheck } from "./form/useLinePriceCheck";
import { useQuoteForm } from "./form/useQuoteForm";
import { useQuoteSectionProgress } from "./form/useQuoteSectionProgress";
import { FormSendReadiness } from "./freight/FormSendReadiness";
import { QuoteFreightSections } from "./freight/QuoteFreightSections";

import type { CustomerSku, Quote } from "@/features/quote/types";
import type { QuickQuote } from "@/lib/domain/quick-quote";
import type { RenderAskCost } from "./form/LinePriceReference";

/**
 * Tạo / sửa báo giá theo thùng (GIAO-DIEN §1.2): khách, giao hàng, dòng hàng, phí và điều khoản. Lưu / Lưu và
 * gửi ở thanh dưới dính (`FormBottomBar`, loại trang Form của mode A). Giá cuối cùng do BE tính; FE chỉ xem trước.
 */
export function QuoteForm({
  quote,
  initialCustomerId,
  initialQuickQuote,
  renderAskCost,
}: {
  quote?: Quote;
  initialCustomerId?: string;
  initialQuickQuote?: QuickQuote;
  /** "Xin giá vốn" beside a line with no cost (P3's button, passed by the page); nothing renders without it. */
  renderAskCost?: RenderAskCost;
}) {
  const router = useRouter();
  const canSend = useCan(QUOTE_PERMISSIONS.update);
  const q = useQuoteForm({ quote, initialCustomerId, initialQuickQuote });
  const { form } = q;
  const [plannedBatches, formLines] = useWatch({
    control: form.control,
    name: ["plannedDeliveryBatches", "lines"],
  });
  const freightStep = 3;
  const shippingStep =
    freightStep + Number(plannedBatchesOf(plannedBatches) > 1 && !!formLines?.length);
  const skusQuery = useCustomerSkus(q.customerId || undefined);
  // 14 BR-04: chỉ SKU riêng đang ACTIVE, thuộc dự án đã chọn (flow audit §2); giữ SKU đã có trên báo giá khi sửa.
  const onQuote = new Set([
    ...(quote?.lines.map((line) => line.sku) ?? []),
    ...(quote?.supplement?.removals.map((line) => line.sku) ?? []),
  ]);
  const { scope } = q.projects;
  const skus: CustomerSku[] = (skusQuery.data ?? []).filter(
    (sku) =>
      onQuote.has(sku.sku) ||
      (sku.status === "ACTIVE" && (!scope || scope.has(sku.sku.toUpperCase()))),
  );
  const perCarton = new Map(quote?.lines.map((line) => [line.sku, line.unitsPerCarton]) ?? []);
  // R5-4: cái/thùng của SKU riêng (khi BE trả) cho dòng chưa lưu; dòng đã lưu dùng số BE ghi trên dòng.
  const unitsPerCartonOf = (sku: string) =>
    perCarton.get(sku) ?? skus.find((option) => option.sku === sku)?.unitsPerCarton ?? null;
  const backHref = quote ? ADMIN_ROUTES.quotes.detail(quote.id) : ADMIN_ROUTES.quotes.list;
  // ADR-0021: one price check of the whole draft, shared by the lines, the summary and the send button.
  const priceCheck = useDraftPriceCheck(form, q.customerId, unitsPerCartonOf);
  const rows = useLineVerdicts(form, priceCheck, skus);
  // F2: dòng lấy từ yêu cầu báo giá của khách giữ SKU (UI-only; BE vẫn nhận đổi dòng).
  const fromRequest = useQuoteFromRequest(quote);
  // A break below its floor, or a plate fee below the plate floor at the last save (BE `QuoteService.send`).
  const needsApproval =
    rows.some((row) => row.verdict === "needsApproval") ||
    (quote?.priceCheck?.plateFees ?? []).some((fee) => fee.needsApproval);
  const locked = q.pending || q.stale || !!q.owner.blockedReason;
  // Flow audit 2026-12-03 §6.3: báo giá bổ sung — vai trò từng dòng, bỏ / giữ lại dòng đơn, thêm SKU.
  const supplement = useSupplementLines({ form, lines: q.lines, quote, unitsPerCartonOf });
  // Kế hoạch 2 (thứ bậc thị giác): mỗi phần đánh số, kèm "✓ Xong" / "Còn thiếu n".
  const progress = useQuoteSectionProgress(form, q.budget, (index) => {
    const line = priceCheck.lineAt(index);
    return !!line.tiers && line.suggested === null;
  });

  return (
    <div className="surface-soft surface-compact content-max">
      <h1 className="sr-only">{quote ? `Sửa báo giá ${quote.quoteNumber}` : "Tạo báo giá"}</h1>
      <form onSubmit={(event) => void q.submit(event)} noValidate className="space-y-6 pb-24">
        {quote && <RevisionNotice quote={quote} />}
        {quote && <MergeAskNotices quote={quote} />}
        {q.stale && <QuoteStaleNotice onReload={q.reload} />}
        <FormErrorNotice message={q.formError} />
        {/* Hai cột chỉ từ 2xl: ở 1366 px bảng dòng hàng cần cả bề ngang, cột tóm tắt xuống dưới. */}
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 2xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-6">
            <QuoteGeneralFields
              form={form}
              customerLocked={!!quote}
              quote={quote}
              projects={q.projects.state}
              progress={<SectionProgress missing={progress.general} />}
            />
            <QuoteLinesEditor
              form={form}
              lines={q.lines}
              quote={quote}
              customerId={q.customerId}
              skus={skus}
              skusState={{
                pending: skusQuery.isPending,
                error: skusQuery.isError,
                fetching: skusQuery.isFetching,
                retry: () => void skusQuery.refetch(),
              }}
              unitsPerCartonOf={unitsPerCartonOf}
              skuLocked={fromRequest}
              supplement={supplementEditorProps(supplement)}
              progress={q.customerId ? <SectionProgress missing={progress.lines} /> : undefined}
              priceCheck={priceCheck}
              renderAskCost={renderAskCost}
            />
            {q.customerId && (
              <section aria-label={QUOTE_FORM_LABELS.sections.freight} className="space-y-4">
                <QuoteFreightSections
                  form={form}
                  quote={quote}
                  budget={q.budget}
                  shippingStep={shippingStep}
                  progress={<SectionProgress missing={progress.freight} />}
                  skus={skus}
                />
              </section>
            )}
            <QuoteTermsField form={form} step={q.customerId ? shippingStep + 2 : freightStep} />
          </div>
          <aside
            aria-label={QUOTE_FORM_LABELS.summary.region}
            className="space-y-3 2xl:sticky 2xl:top-4"
          >
            <QuoteSummaryPanel
              customerId={q.customerId}
              quote={quote}
              customerSkus={skus}
              rows={rows}
            />
            {canSend && q.customerId && (
              <FormSendReadiness
                form={form}
                estimateReady={q.budget.estimateReady}
                unmeasuredSkus={q.budget.unmeasuredSkus}
              />
            )}
          </aside>
        </div>
        <QuoteFormBar
          editing={!!quote}
          dirty={form.formState.isDirty}
          canSend={canSend}
          locked={locked}
          pending={q.pending}
          needsApproval={needsApproval}
          owner={q.owner}
          onDiscard={() => router.push(backHref)}
          onSubmitAndSend={() => void q.submitAndSend()}
        />
      </form>
    </div>
  );
}
