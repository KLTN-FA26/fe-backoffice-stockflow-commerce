"use client";

import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, QUOTE_PERMISSIONS } from "@/constants";
import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";

import { useCan } from "@/lib/auth";

import { DocumentFoot, DocumentSheet } from "@/components/shared/DocumentSheet";
import { FormErrorNotice } from "@/components/shared/FormErrorNotice";
import { ObjectHeader } from "@/components/shared/ObjectPage";

import { MergeAskNotices } from "./amendment/MergeAskNotices";
import { supplementEditorProps } from "./amendment/supplement-editor";
import { SupplementNote } from "./amendment/SupplementNote";
import { useSupplementLines } from "./amendment/useSupplementLines";
import { RevisionNotice } from "./detail/QuoteNotices";
import { QuoteRebaseNotice } from "./detail/QuoteRebaseNotice";
import { QuoteBatchesPreview } from "./form/QuoteBatchesPreview";
import { QuoteFormBar } from "./form/QuoteFormBar";
import { QuoteFormHead } from "./form/QuoteFormHead";
import { QuoteLinesEditor } from "./form/QuoteLinesEditor";
import { QuotePriceWarnings } from "./form/QuotePriceWarnings";
import { QuoteStaleNotice } from "./form/QuoteStaleNotice";
import { QuoteTermsNote } from "./form/QuoteTermsNote";
import { QuoteTotalsPreview } from "./form/QuoteTotalsPreview";
import { useLineVerdicts } from "./form/useLineVerdicts";
import { useDraftPriceCheck } from "./form/useLinePriceCheck";
import { useQuoteForm } from "./form/useQuoteForm";
import { quoteHeading } from "./quote-heading";

import type { Quote } from "@/features/quote/types";

/**
 * Editing a draft quote on the quote itself (owner 30/12/2026): one sheet in the order of the paper the customer gets -
 * who, where and until when; the goods with their fees; the totals last. The customer, lines, cartons, address and batches
 * are the costed pricing request's (HOP-DONG-API 2026-12-18 §6.2, read only); Sales type the carton prices, surcharges,
 * plate fees and the validity. No expected warehouse and no shipping fee (owner 18/12/2026). Save / save and send stay in
 * the bar at the bottom. The final price is worked out by the BE.
 */
export function QuoteForm({ quote }: { quote: Quote }) {
  const router = useRouter();
  const canSend = useCan(QUOTE_PERMISSIONS.update);
  const q = useQuoteForm({ quote });
  const { form } = q;
  const unitsOf = new Map(quote.lines.map((line) => [line.sku, line.unitsPerCarton ?? null]));
  const unitsPerCartonOf = (sku: string) => unitsOf.get(sku) ?? null;
  // ADR-0021: one price check of the whole draft, shared by the lines, the warnings and the send button.
  const priceCheck = useDraftPriceCheck(form, quote);
  const suggestedOf = (index: number) => priceCheck.lineAt(index).suggested;
  const rows = useLineVerdicts(form, priceCheck, quote);
  // A break below its floor, or a plate fee below the plate floor at the last save (BE `QuoteService.send`).
  const needsApproval =
    rows.some((row) => row.verdict === "needsApproval") ||
    (quote.priceCheck?.plateFees ?? []).some((fee) => fee.needsApproval);
  const locked = q.pending || q.stale || !!q.owner.blockedReason;
  // Flow audit 2026-12-03 §6.3: báo giá bổ sung — vai trò từng dòng, bỏ / giữ lại dòng đơn, tổng đơn trước bổ sung.
  const supplement = supplementEditorProps(useSupplementLines({ form, quote, unitsPerCartonOf }));

  return (
    <div className="surface-soft surface-compact content-max">
      <ObjectHeader {...quoteHeading(quote)} />
      <form onSubmit={(event) => void q.submit(event)} noValidate className="space-y-4 pb-24">
        <RevisionNotice quote={quote} />
        <QuoteRebaseNotice quote={quote} />
        <MergeAskNotices quote={quote} />
        {q.stale && <QuoteStaleNotice onReload={q.reload} />}
        <FormErrorNotice message={q.formError} />
        <DocumentSheet label={D.sheet}>
          <QuoteFormHead form={form} quote={quote} />
          <QuoteLinesEditor
            form={form}
            lines={q.lines}
            quote={quote}
            supplement={supplement}
            priceCheck={priceCheck}
          />
          <DocumentFoot
            aside={
              <>
                <QuotePriceWarnings quote={quote} rows={rows} />
                <QuoteBatchesPreview form={form} quote={quote} suggestedOf={suggestedOf} />
                <SupplementNote quote={quote} />
                <QuoteTermsNote form={form} />
              </>
            }
          >
            <QuoteTotalsPreview
              form={form}
              quote={quote}
              suggestedOf={suggestedOf}
              orderTotalBefore={supplement?.orderTotalBefore}
            />
          </DocumentFoot>
        </DocumentSheet>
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
