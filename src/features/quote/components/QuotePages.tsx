"use client";

import { useSearchParams } from "next/navigation";

import { ADMIN_ROUTES, QUOTE_PERMISSIONS } from "@/constants";
import { QUICK_QUOTE_PARAM } from "@/constants/chat-projects";

import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { parseQuickQuote } from "@/lib/domain/quick-quote";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { useQuote } from "@/features/quote/queries";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { QUOTE_COPY } from "./copy";
import { QuoteForm } from "./QuoteForm";

import type { RenderAskCost } from "./form/LinePriceReference";

/** "Xin giá vốn" of a line with no cost: P3's button, passed in by the page (this feature does not import it). */
interface AskCostSlot {
  renderAskCost?: RenderAskCost;
}

function CreateContent({ renderAskCost }: AskCostSlot) {
  const params = useSearchParams();
  return (
    <QuoteForm
      initialCustomerId={params.get("customerId") ?? undefined}
      initialQuickQuote={parseQuickQuote(params.get(QUICK_QUOTE_PARAM))}
      renderAskCost={renderAskCost}
    />
  );
}

export function QuoteCreate({ renderAskCost }: AskCostSlot = {}) {
  return (
    <PermissionBoundary
      permissions={[QUOTE_PERMISSIONS.viewPage, QUOTE_PERMISSIONS.create]}
      variant="detail"
    >
      <CreateContent renderAskCost={renderAskCost} />
    </PermissionBoundary>
  );
}

function EditContent({ id, renderAskCost }: { id: string } & AskCostSlot) {
  const canRead = useCan(QUOTE_PERMISSIONS.read);
  const query = useQuote(id, { enabled: canRead });
  // Breadcrumb ghi số báo giá thay cho UUID của đường dẫn, như trang chi tiết (WF-02 audit).
  useBreadcrumbLabel(id, query.data?.quoteNumber);
  const back = { href: ADMIN_ROUTES.quotes.detail(id), label: "Về báo giá" };
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={QUOTE_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending) return <PageSkeleton variant="form" />;
  // Chỉ báo giá nháp được sửa (BE PUT chỉ nhận DRAFT); nháp đang chờ duyệt giá phải rút lại trước (14 BR-10, BE 409
  // QUOTE_PRICE_REVIEW_PENDING).
  if (query.data.status !== "DRAFT" || query.data.priceReviewPending)
    return (
      <LoadErrorState
        error={null}
        kind="forbidden"
        copy={{
          ...QUOTE_COPY,
          forbiddenDescription: query.data.priceReviewPending
            ? "Báo giá đang chờ duyệt giá — rút lại ở trang báo giá rồi mới sửa được."
            : "Chỉ báo giá nháp mới sửa được nội dung.",
        }}
        back={back}
      />
    );
  return <QuoteForm quote={query.data} renderAskCost={renderAskCost} />;
}

export function QuoteEdit({ id, renderAskCost }: { id: string } & AskCostSlot) {
  return (
    <PermissionBoundary
      permissions={[QUOTE_PERMISSIONS.viewPage, QUOTE_PERMISSIONS.update]}
      variant="detail"
    >
      <EditContent id={id} renderAskCost={renderAskCost} />
    </PermissionBoundary>
  );
}
