"use client";

import { useRouter } from "next/navigation";
import { LoaderCircle, Send } from "lucide-react";

import { ADMIN_ROUTES, QUOTE_PERMISSIONS } from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { QUOTE_PRICE_APPROVAL_DEFAULT_PERCENT } from "@/constants/numbers";
import { useCan } from "@/lib/auth";
import { useCustomerSkus } from "@/features/quote/queries";
import { useQuoteFromRequest } from "@/features/quote/source-request";
import { FORM_BAR_ACTION_CLASS, FormBottomBar } from "@/components/backoffice/FormBottomBar";
import { SalesOwnerAccessNote } from "@/components/backoffice/SalesOwnerNotes";
import { DiscardChangesButton } from "@/components/shared/DiscardChangesButton";
import { FormErrorNotice } from "@/components/shared/FormErrorNotice";
import { Button } from "@/components/ui/button";

import { ChangeRequestNotice } from "./detail/QuoteNotices";
import { QuoteGeneralFields, QuoteTermsField } from "./form/QuoteGeneralFields";
import { QuoteLinesEditor } from "./form/QuoteLinesEditor";
import { QuoteStaleNotice } from "./form/QuoteStaleNotice";
import { QuoteSummaryPanel, useLineVerdicts } from "./form/QuoteSummaryPanel";
import { useQuoteForm } from "./form/useQuoteForm";
import { FormSendReadiness } from "./freight/FormSendReadiness";
import { QuoteFreightSections } from "./freight/QuoteFreightSections";

import type { CustomerSku, Quote } from "@/features/quote/types";

const S = QUOTE_FORM_LABELS.summary;

/**
 * Tạo / sửa báo giá nháp theo thùng (GIAO-DIEN §1.2). Các mục theo thứ tự nhập: khách & giao hàng → dòng hàng (một bảng,
 * giá một thùng — F3) → vận chuyển & phí → điều khoản; cột phải gọn (khách, kiểm tra giá, đủ điều kiện gửi); Lưu / Lưu và
 * gửi ở thanh dưới dính (`FormBottomBar`, loại trang Form của mode A). Giá cuối cùng do BE tính; FE chỉ xem trước.
 */
export function QuoteForm({
  quote,
  initialCustomerId,
}: {
  quote?: Quote;
  initialCustomerId?: string;
}) {
  const router = useRouter();
  const canSend = useCan(QUOTE_PERMISSIONS.update);
  const q = useQuoteForm({ quote, initialCustomerId });
  const { form } = q;
  const skusQuery = useCustomerSkus(q.customerId || undefined);
  // 14 BR-04: chỉ SKU riêng đang ACTIVE; giữ SKU đã có trên báo giá để không mất dòng khi sửa.
  const onQuote = new Set(quote?.lines.map((line) => line.sku) ?? []);
  const skus: CustomerSku[] = (skusQuery.data ?? []).filter(
    (sku) => sku.status === "ACTIVE" || onQuote.has(sku.sku),
  );
  const perCarton = new Map(quote?.lines.map((line) => [line.sku, line.unitsPerCarton]) ?? []);
  // R5-4: cái/thùng của SKU riêng (khi BE trả) cho dòng chưa lưu; dòng đã lưu dùng số BE ghi trên dòng.
  const unitsPerCartonOf = (sku: string) =>
    perCarton.get(sku) ?? skus.find((option) => option.sku === sku)?.unitsPerCarton ?? null;
  const backHref = quote ? ADMIN_ROUTES.quotes.detail(quote.id) : ADMIN_ROUTES.quotes.list;
  // Ngưỡng duyệt giá BE đã dùng cho bản nháp này; báo giá mới chưa có thì lấy mặc định của BE (chỉ để xem trước).
  const threshold =
    quote?.priceCheck?.thresholdPercent ??
    quote?.priceReview?.thresholdPercent ??
    QUOTE_PRICE_APPROVAL_DEFAULT_PERCENT;
  const rows = useLineVerdicts(form, q.customerId, skus, threshold);
  // F2: dòng lấy từ yêu cầu báo giá của khách giữ SKU (UI-only; BE vẫn nhận đổi dòng).
  const fromRequest = useQuoteFromRequest(quote);
  const needsApproval = rows.some((row) => row.verdict === "needsApproval");
  // BR-S12: khách có người phụ trách khác → không lưu / gửi được (BE 409 CUSTOMER_OWNED_BY_OTHER_SALES). UI-only.
  const ownerBlocked = q.owner.blockedReason ?? null;
  const locked = q.pending || q.stale || !!ownerBlocked;

  return (
    <div className="surface-soft surface-compact content-max">
      <h1 className="sr-only">{quote ? `Sửa báo giá ${quote.quoteNumber}` : "Tạo báo giá"}</h1>
      <form onSubmit={(event) => void q.submit(event)} noValidate className="space-y-4 pb-24">
        {quote?.status === "DRAFT" && <ChangeRequestNotice history={quote.history} />}
        {q.stale && <QuoteStaleNotice onReload={q.reload} />}
        <FormErrorNotice message={q.formError} />
        {/* Hai cột chỉ từ 2xl: ở 1366 px bảng dòng hàng cần cả bề ngang, cột tóm tắt xuống dưới. */}
        <div className="grid items-start gap-4 2xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-4">
            <QuoteGeneralFields form={form} customerLocked={!!quote} quote={quote} />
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
              thresholdPercent={threshold}
            />
            {q.customerId && (
              <section aria-label={QUOTE_FORM_LABELS.sections.freight} className="space-y-4">
                <QuoteFreightSections form={form} quote={quote} budget={q.budget} />
              </section>
            )}
            <QuoteTermsField form={form} />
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
              thresholdPercent={threshold}
            />
            {canSend && q.customerId && (
              <FormSendReadiness form={form} estimateReady={q.budget.estimateReady} />
            )}
          </aside>
        </div>
        <FormBottomBar note={<SalesOwnerAccessNote access={q.owner} id="quote-owner-blocked" />}>
          <DiscardChangesButton
            dirty={form.formState.isDirty}
            onDiscard={() => router.push(backHref)}
            size="sm"
            className={FORM_BAR_ACTION_CLASS.outline}
          />
          <Button
            type="submit"
            size="sm"
            variant={canSend ? "outline" : "default"}
            disabled={locked}
            title={ownerBlocked ?? undefined}
            aria-describedby={ownerBlocked ? "quote-owner-blocked" : undefined}
            className={canSend ? FORM_BAR_ACTION_CLASS.outline : FORM_BAR_ACTION_CLASS.primary}
          >
            {q.pending && <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />}
            {quote ? "Lưu báo giá" : "Lưu nháp"}
          </Button>
          {canSend && (
            // Gửi cần bản đã lưu (BE tính tổng, thuế, kiểm giá): lưu rồi mở hộp xác nhận gửi ở trang báo giá.
            <Button
              type="button"
              size="sm"
              disabled={locked}
              title={ownerBlocked ?? undefined}
              onClick={() => void q.submitAndSend()}
              className={FORM_BAR_ACTION_CLASS.primary}
            >
              <Send className="size-3.5" aria-hidden="true" />
              {needsApproval ? S.saveAndSendForApproval : S.saveAndSend}
            </Button>
          )}
        </FormBottomBar>
      </form>
    </div>
  );
}
