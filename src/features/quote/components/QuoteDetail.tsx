"use client";

import {
  ADMIN_ROUTES,
  QUOTE_PERMISSIONS,
  QUOTE_PRICE_REVIEW_LABELS,
  QUOTE_STATUS_LABELS,
} from "@/constants";
import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { useQuote } from "@/features/quote/queries";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DetailSection } from "@/components/shared/DetailSection";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { MergeAskNotices } from "./amendment/MergeAskNotices";
import { QuoteHeaderActions } from "./amendment/QuoteHeaderActions";
import { SupplementPanel } from "./amendment/SupplementPanel";
import { QUOTE_COPY, QUOTE_LIST_LABELS, QUOTE_STATUS_TONE_KEY } from "./copy";
import { QuoteBatchAmounts } from "./detail/QuoteBatchAmounts";
import { QuoteFeesTotals } from "./detail/QuoteFeesTotals";
import { QuoteHeaderFacts } from "./detail/QuoteHeaderFacts";
import { QuoteHistory } from "./detail/QuoteHistory";
import { QuoteLinesTable } from "./detail/QuoteLinesTable";
import { QuoteOverviewPanel } from "./detail/QuoteOverviewPanel";
import { QuoteRebaseNotice } from "./detail/QuoteRebaseNotice";
import { QuoteStatusStrip } from "./detail/QuoteStatusStrip";
import { QuotePriceReviewSection } from "./price-review/QuotePriceReviewSection";
import { useDecidesPrice } from "./price-review/usePriceDecision";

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
  // Đang chờ duyệt giá thì "Chờ duyệt giá" là trạng thái duy nhất ở đầu trang (báo giá vẫn là Nháp ở BE)
  const waitingPrice = quote.status === "DRAFT" && quote.priceReviewPending;
  const priceReview = (
    <QuotePriceReviewSection quote={quote} customerHistorySlot={customerHistorySlot} />
  );

  return (
    // Object page ERP (backoffice-erp-ui B10, GIAO-DIEN §2.2): header (số báo giá, trạng thái, dữ kiện chính, một nút
    // chính) → MỘT dải thông báo có lối đi tiếp → khung hồ sơ → dòng báo giá, kiểm giá (khi có dòng cần duyệt), phí & tổng,
    // giá trị dự kiến theo đợt hiện thẳng → lịch sử. Không còn phần vận chuyển (chủ dự án 18/12/2026). Người đang phải
    // duyệt giá thì đọc giá gửi duyệt trước tiên, ngay dưới nút Duyệt; ai khác và lúc khác giữ thứ tự trên.
    <div className="surface-soft surface-compact content-max">
      <ObjectHeader
        name={
          quote.revision > 1
            ? `${quote.quoteNumber} · ${QUOTE_LIST_LABELS.revision(quote.revision)}`
            : quote.quoteNumber
        }
        status={
          waitingPrice
            ? {
                tone: QUOTE_STATUS_TONE_KEY.CHANGES_REQUESTED,
                label: QUOTE_PRICE_REVIEW_LABELS.badge,
              }
            : {
                tone: QUOTE_STATUS_TONE_KEY[quote.status],
                label: QUOTE_STATUS_LABELS[quote.status],
              }
        }
        meta={<QuoteHeaderFacts quote={quote} />}
        actions={<QuoteHeaderActions quote={quote} />}
      />
      <div className="mb-5 space-y-2 empty:hidden">
        <QuoteStatusStrip key={quote.id} quote={quote} />
        <QuoteRebaseNotice quote={quote} />
        {/* Flow audit 2026-12-03 §4.4: yêu cầu gộp của khách đang chờ — một dải cho mỗi yêu cầu. */}
        <MergeAskNotices quote={quote} />
      </div>
      {decidesPrice && <div className="mb-5 space-y-5">{priceReview}</div>}
      <QuoteOverviewPanel quote={quote} />
      <div className="mb-6 space-y-5">
        <SupplementPanel quote={quote} />
        <QuoteLinesTable quote={quote} />
        {!decidesPrice && priceReview}
        {/* Kế hoạch v2 FE-4a: "Soát giá (trợ lý)" dưới phần kiểm giá cũ; không truyền khe → không vẽ gì */}
        {assistantSlot?.({
          quoteId: quote.id,
          quoteNumber: quote.quoteNumber,
          status: quote.status,
        })}
        <QuoteFeesTotals quote={quote} />
        <QuoteBatchAmounts quote={quote} />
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
