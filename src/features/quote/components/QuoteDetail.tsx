"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";

import { ADMIN_ROUTES, QUOTE_PERMISSIONS, QUOTE_STATUS_LABELS } from "@/constants";
import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { useQuote } from "@/features/quote/queries";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { MergeAskNotices } from "./amendment/MergeAskNotices";
import { QuoteHeaderActions } from "./amendment/QuoteHeaderActions";
import { SupplementPanel } from "./amendment/SupplementPanel";
import { QUOTE_COPY, QUOTE_LIST_LABELS, QUOTE_STATUS_TONE_KEY } from "./copy";
import { QuoteFeesTotals } from "./detail/QuoteFeesTotals";
import { QuoteHeaderFacts } from "./detail/QuoteHeaderFacts";
import { QuoteHistory } from "./detail/QuoteHistory";
import { QuoteLineFreightTable } from "./detail/QuoteLineFreightTable";
import { QuoteLinesTable } from "./detail/QuoteLinesTable";
import { QuoteOverviewPanel } from "./detail/QuoteOverviewPanel";
import { QuoteStatusStrip } from "./detail/QuoteStatusStrip";
import { QuoteShippingFeeDetail } from "./pricing/QuoteShippingFeeDetail";
import { PriceReviewBadge } from "./price-review/PriceReviewBadge";
import { QuotePriceReviewSection } from "./price-review/QuotePriceReviewSection";
import { QuoteShippingEstimateCard } from "./shipping-estimate/QuoteShippingEstimateCard";

import type { QuoteDetailProps } from "../assistant-slot";

/** GIAO-DIEN §2.2: phần nội bộ (vận chuyển) và lịch sử vào tab; dòng hàng, kiểm giá, tổng hiện thẳng. */
const TABS = ["shipping", "history"] as const;
const TAB_LABELS = { shipping: "Vận chuyển (nội bộ)", history: "Lịch sử" } as const;

function QuoteDetailContent({ id, assistantSlot, customerHistorySlot }: QuoteDetailProps) {
  const canRead = useCan(QUOTE_PERMISSIONS.read);
  const query = useQuote(id, { enabled: canRead });
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("shipping"));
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

  return (
    // Object page ERP (backoffice-erp-ui B10, GIAO-DIEN §2.2): header (số báo giá, trạng thái, dữ kiện chính, một nút
    // chính) → MỘT dải thông báo có lối đi tiếp → khung hồ sơ → dòng báo giá, kiểm giá (khi có dòng cần duyệt), phí & tổng
    // hiện thẳng → tab "Vận chuyển (nội bộ)" / "Lịch sử".
    <div className="surface-soft surface-compact content-max">
      <ObjectHeader
        name={
          quote.revision > 1
            ? `${quote.quoteNumber} · ${QUOTE_LIST_LABELS.revision(quote.revision)}`
            : quote.quoteNumber
        }
        statusInline
        status={{
          tone: QUOTE_STATUS_TONE_KEY[quote.status],
          label: QUOTE_STATUS_LABELS[quote.status],
        }}
        meta={
          <>
            <QuoteHeaderFacts quote={quote} />
            {quote.status === "DRAFT" && quote.priceReviewPending && <PriceReviewBadge />}
          </>
        }
        actions={<QuoteHeaderActions quote={quote} />}
      />
      <div className="mb-5 space-y-2">
        <QuoteStatusStrip quote={quote} />
        {/* Flow audit 2026-12-03 §4.4: yêu cầu gộp của khách đang chờ — một dải cho mỗi yêu cầu. */}
        <MergeAskNotices quote={quote} />
      </div>
      <QuoteOverviewPanel quote={quote} />
      <div className="mb-6 space-y-5">
        <SupplementPanel quote={quote} />
        <QuoteLinesTable quote={quote} />
        <QuotePriceReviewSection quote={quote} customerHistorySlot={customerHistorySlot} />
        {/* Kế hoạch v2 FE-4a: "Soát giá (trợ lý)" dưới phần kiểm giá cũ; không truyền khe → không vẽ gì */}
        {assistantSlot?.({
          quoteId: quote.id,
          quoteNumber: quote.quoteNumber,
          status: quote.status,
        })}
        <QuoteFeesTotals quote={quote} />
        <QuoteShippingFeeDetail quote={quote} />
      </div>
      <PageTabs
        tabs={TABS.map((value) => ({ value, label: TAB_LABELS[value] }))}
        value={tab}
        onChange={(next) => void setTab(next)}
        idPrefix="quote-detail"
        ariaLabel="Thông tin báo giá"
      />
      <PageTabPanel idPrefix="quote-detail" value={tab}>
        {tab === "shipping" ? (
          <div className="space-y-5">
            {/* E-BO3: internal shipping estimate (gated inside on sales-quote-shipping-estimates:READ / :CREATE). */}
            <QuoteShippingEstimateCard quote={quote} />
            <QuoteLineFreightTable lines={quote.lines} />
          </div>
        ) : (
          <QuoteHistory history={quote.history} />
        )}
      </PageTabPanel>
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
