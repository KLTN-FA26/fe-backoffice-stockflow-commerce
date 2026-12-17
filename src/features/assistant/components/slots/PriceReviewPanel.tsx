"use client";

import { ASSISTANT_PERMISSIONS } from "@/constants/assistant";
import { PRICE_BAND_AS_OF_LABELS, PRICE_REVIEW_FLAG_LABELS } from "@/constants/labels-assistant";
import { ASSISTANT_PRICE_REVIEW_LABELS as L } from "@/constants/labels-assistant-slots";

import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { DetailSection } from "@/components/shared/DetailSection";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/shared/Skeleton";

import { useAssistantGate } from "../../gate";
import { usePriceReview } from "../../queries";
import { isForbidden, labelOf } from "../../selectors";
import { AssistantChip } from "../AssistantChip";
import { priceReviewColumns } from "./price-review-columns";
import { SlotLoadError } from "./SlotLoadError";

import type { PriceReview } from "../../types";

const MONO = "font-[family-name:var(--font-mono)] tabular-nums";
type Credit = NonNullable<PriceReview["credit"]>;

/** Tín dụng của khách — chỉ khi BE trả (`credit` null khi người xem thiếu `customer-credit-profiles:READ`). */
function CreditFacts({ credit }: { credit: Credit }) {
  const C = L.credit;
  const money = (amount: number) => (
    <span className={MONO}>{formatMoney(amount, credit.currency)}</span>
  );
  return (
    <DetailPanel title={C.title}>
      <FactGrid columns={3}>
        <Fact label={C.limit}>{credit.limit == null ? C.noLimit : money(credit.limit)}</Fact>
        <Fact label={C.outstanding}>{money(credit.outstanding)}</Fact>
        <Fact label={C.overdue}>{money(credit.overdue)}</Fact>
        {credit.available != null && <Fact label={C.available}>{money(credit.available)}</Fact>}
        {credit.oldestOverdueDueDate && (
          <Fact label={C.oldestOverdue}>{formatDate(credit.oldestOverdueDueDate)}</Fact>
        )}
      </FactGrid>
    </DetailPanel>
  );
}

function PriceReviewBody({ review }: { review: PriceReview }) {
  return (
    <div className="space-y-3">
      {review.flags.length > 0 && (
        <div aria-label={L.flags} role="group" className="flex flex-wrap gap-1.5">
          {review.flags.map((flag, index) => (
            <AssistantChip
              key={`${flag ?? "other"}-${index}`}
              tone="warning"
              label={labelOf(PRICE_REVIEW_FLAG_LABELS, flag)}
            />
          ))}
        </div>
      )}
      <DataTable
        columns={priceReviewColumns()}
        data={review.lines}
        rowKey={(row) => String(row.lineNo)}
        caption={L.caption}
        dense
        emptyState={<EmptyState title={L.empty} className={IN_TABLE_EMPTY_CLASS} />}
      />
      {review.credit && <CreditFacts credit={review.credit} />}
    </div>
  );
}

/**
 * "Soát giá (trợ lý)" (contract §1.4; BE `PriceReviewResponse`) — khe của chi tiết báo giá, dưới phần duyệt giá
 * (`QuotePriceReviewSection`, nơi quyết có cần duyệt hay không). Chỉ là gợi ý thêm: giá sàn / đề xuất của khung giá (hôm
 * nay hoặc lúc gửi — `bandAsOf`), giá bán gần nhất và tín dụng của khách; không bao giờ có giá vốn.
 */
export function PriceReviewPanel({ quoteId }: { quoteId: string }) {
  // Backend phải re-check: `@RequiresPermission(sales-quote-price-approvals:APPROVE)` — đúng người thấy màn duyệt giá
  const enabled = useAssistantGate(ASSISTANT_PERMISSIONS.priceReview);
  const query = usePriceReview(quoteId, enabled);
  if (!enabled) return null;
  if (query.isError && isForbidden(query.error)) return null;
  return (
    <DetailSection bare title={L.title}>
      <p className="text-ink-tertiary mb-3 text-xs">
        {L.hint}
        {query.data?.bandAsOf && ` · ${PRICE_BAND_AS_OF_LABELS[query.data.bandAsOf]}`}
      </p>
      {query.isPending ? (
        <div aria-busy="true" aria-label={L.loading} className="space-y-2">
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : query.isError ? (
        <SlotLoadError
          error={query.error}
          retryLabel={L.retry}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <PriceReviewBody review={query.data} />
      )}
    </DetailSection>
  );
}
