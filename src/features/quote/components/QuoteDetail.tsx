"use client";

import { ADMIN_ROUTES, QUOTE_PERMISSIONS } from "@/constants";
import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { useQuote } from "@/features/quote/queries";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DetailSection } from "@/components/shared/DetailSection";
import { LifecycleSteps, ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { AppliedSupplements } from "./amendment/AppliedSupplements";
import { MergeAskNotices } from "./amendment/MergeAskNotices";
import { QuoteHeaderActions } from "./amendment/QuoteHeaderActions";
import { QUOTE_COPY } from "./copy";
import { QuoteHistory } from "./detail/QuoteHistory";
import { QuoteRebaseNotice } from "./detail/QuoteRebaseNotice";
import { QuoteStatusStrip } from "./detail/QuoteStatusStrip";
import { QuotePriceReviewSection } from "./price-review/QuotePriceReviewSection";
import { useDecidesPrice } from "./price-review/usePriceDecision";
import { quoteHeading } from "./quote-heading";
import { quoteLifecycle } from "./quote-lifecycle";
import { QuoteSheet } from "./sheet/QuoteSheet";

import type { QuoteDetailProps } from "../assistant-slot";

const QUOTE_HISTORY_TITLE = "Lịch sử";

function QuoteDetailContent({ id, assistantSlot, customerHistorySlot }: QuoteDetailProps) {
  const canRead = useCan(QUOTE_PERMISSIONS.read);
  const query = useQuote(id, { enabled: canRead });
  const decidesPrice = useDecidesPrice(query.data);
  useBreadcrumbLabel(id, query.data?.quoteNumber);
  const back = { href: ADMIN_ROUTES.quotes.list };
  if (!canRead) return <LoadErrorState error={null} kind="no-read" copy={QUOTE_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={QUOTE_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending) return <PageSkeleton variant="detail" />;
  const quote = query.data;
  const priceReview = (
    <QuotePriceReviewSection quote={quote} customerHistorySlot={customerHistorySlot} />
  );

  return (
    // The quote as the paper it is (owner 30/12/2026): number, status and the one main button; where it stands and the one
    // thing to know now; then the sheet - who, where, goods with their fees, the grand total last. The person who has to
    // decide its prices reads those first, right under the button; for anyone else, and at any other time, they follow.
    <div className="surface-soft surface-compact content-max">
      <ObjectHeader {...quoteHeading(quote)} actions={<QuoteHeaderActions quote={quote} />} />
      <div className="mb-5 space-y-4">
        <LifecycleSteps label="Vòng đời báo giá" {...quoteLifecycle(quote)} />
        <div className="space-y-2 empty:hidden">
          <QuoteStatusStrip key={quote.id} quote={quote} />
          <QuoteRebaseNotice quote={quote} />
          {/* Flow audit 2026-12-03 §4.4: yêu cầu gộp của khách đang chờ — một dải cho mỗi yêu cầu. */}
          <MergeAskNotices quote={quote} />
        </div>
      </div>
      <div className="mb-6 space-y-5">
        {decidesPrice && priceReview}
        <QuoteSheet quote={quote} />
        <AppliedSupplements quote={quote} />
        {!decidesPrice && priceReview}
        {/* Kế hoạch v2 FE-4a: "Soát giá (trợ lý)" dưới phần kiểm giá cũ; không truyền khe → không vẽ gì */}
        {assistantSlot?.({
          quoteId: quote.id,
          quoteNumber: quote.quoteNumber,
          status: quote.status,
        })}
      </div>
      {/* A table carries its own frame: the section around it has none (backoffice-erp-ui B14). */}
      <DetailSection title={QUOTE_HISTORY_TITLE} bare>
        <QuoteHistory history={quote.history} />
      </DetailSection>
    </div>
  );
}

export function QuoteDetail({ id, assistantSlot, customerHistorySlot }: QuoteDetailProps) {
  return (
    <PermissionBoundary permissions={[QUOTE_PERMISSIONS.viewPage]}>
      <QuoteDetailContent
        id={id}
        assistantSlot={assistantSlot}
        customerHistorySlot={customerHistorySlot}
      />
    </PermissionBoundary>
  );
}
