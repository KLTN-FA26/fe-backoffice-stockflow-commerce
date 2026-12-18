"use client";

import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { ADMIN_ROUTES, QUOTE_PERMISSIONS } from "@/constants";
import { QUOTE_DEAL_LABELS, QUOTE_DEAL_PARAMS } from "@/constants/labels-quote-deal";

import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { quoteErrorMessage } from "@/features/quote/errors";
import { useDrawQuote } from "@/features/quote/mutations";
import { useQuote } from "@/features/quote/queries";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Notice } from "@/components/shared/Notice";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { QUOTE_COPY } from "./copy";
import { QuoteForm } from "./QuoteForm";

/**
 * Lập báo giá = rút từ một yêu cầu giá đã có giá vốn (HOP-DONG-API 2026-12-18 §6.1; không còn lập tay): trang mở với
 * `?pricingRequestId=`, gọi BE một lần (idempotent: bấm lại trả cùng báo giá) rồi mở form sửa của bản nháp vừa lập.
 */
function DrawContent() {
  const router = useRouter();
  const pricingRequestId = useSearchParams().get(QUOTE_DEAL_PARAMS.pricingRequestId) ?? "";
  const draw = useDrawQuote();
  const asked = useRef(false);
  useEffect(() => {
    if (!pricingRequestId || asked.current) return;
    asked.current = true;
    draw.mutate(
      { pricingRequestId },
      { onSuccess: (quote) => router.replace(ADMIN_ROUTES.quotes.edit(quote.id)) },
    );
  }, [pricingRequestId, draw, router]);
  if (!pricingRequestId)
    return (
      <div className="surface-soft content-max">
        <EmptyState title={QUOTE_DEAL_LABELS.drawNeedsRequest} />
      </div>
    );
  if (draw.isError)
    return (
      <div className="surface-soft content-max">
        <Notice tone="danger" live>
          <strong>{QUOTE_DEAL_LABELS.drawFailed}:</strong> {quoteErrorMessage(draw.error)}
        </Notice>
      </div>
    );
  return <PageSkeleton variant="form" />;
}

export function QuoteCreate() {
  return (
    <PermissionBoundary
      permissions={[QUOTE_PERMISSIONS.viewPage, QUOTE_PERMISSIONS.create]}
      variant="detail"
    >
      <DrawContent />
    </PermissionBoundary>
  );
}

function EditContent({ id }: { id: string }) {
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
  // Re-mount on a new version from a rebase (§6.3): the form's lines are the new revision's.
  return <QuoteForm key={query.data.pricingRequest?.id ?? query.data.id} quote={query.data} />;
}

export function QuoteEdit({ id }: { id: string }) {
  return (
    <PermissionBoundary
      permissions={[QUOTE_PERMISSIONS.viewPage, QUOTE_PERMISSIONS.update]}
      variant="detail"
    >
      <EditContent id={id} />
    </PermissionBoundary>
  );
}
