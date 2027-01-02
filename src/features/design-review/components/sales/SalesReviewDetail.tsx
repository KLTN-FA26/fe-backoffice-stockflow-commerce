"use client";

import { useState } from "react";

import {
  ADMIN_ROUTES,
  DESIGN_ROUND_LABELS,
  DESIGN_SALES_REVIEW_LABELS as S,
  DESIGN_SALES_REVIEW_PERMISSIONS,
} from "@/constants";

import { useCan, usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatDateTime } from "@/lib/format/date";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { designReviewErrorMessage, isUncertainOutcome } from "@/features/design-review/errors";
import { useForwardSalesDesigns } from "@/features/design-review/sales-mutations";
import { useSalesReview } from "@/features/design-review/sales-queries";
import {
  forwardableInRound,
  SALES_FORWARD_BATCH_MAX,
  salesDone,
  salesProgressText,
} from "@/features/design-review/sales-selectors";
import { waitingSince } from "@/features/design-review/selectors";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { RelatedConversationLink } from "@/components/backoffice/RelatedConversationLink";
import { OBJECT_ACTION_CLASS } from "@/components/shared/ObjectActions";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import { REVIEW_ROUNDS_COPY } from "../copy";
import { SalesDesignsPanel } from "./SalesDesignsPanel";
import { SalesForwardResult } from "./SalesForwardResult";
import { useSalesReturn } from "./SalesReturn";

import type { SalesForwardOutcome } from "@/features/design-review/types";

function SalesReviewDetailContent({ roundId }: { roundId: string }) {
  const can = usePermissionChecker();
  const query = useSalesReview(roundId);
  const forward = useForwardSalesDesigns(roundId);
  const giveBack = useSalesReturn(roundId);
  const [outcomes, setOutcomes] = useState<SalesForwardOutcome[] | null>(null);
  const [now] = useState(() => new Date());
  useBreadcrumbLabel(roundId, query.data?.projectName);
  const canForward = useCan(DESIGN_SALES_REVIEW_PERMISSIONS.approve);

  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={REVIEW_ROUNDS_COPY}
        back={{ href: ADMIN_ROUTES.designSalesReviews.list, label: S.backToList }}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending) return <PageSkeleton variant="detail" />;
  const round = query.data;
  const waiting = forwardableInRound(round);
  // BE nhận 1–20 bản mỗi lần: 20 bản đầu bây giờ, phần còn lại ở lần "Chuyển tất cả" sau.
  const batch = waiting.slice(0, SALES_FORWARD_BATCH_MAX);
  const rest = waiting.length - batch.length;
  const open = !salesDone(round);
  const waited = open ? waitingSince({ reviewRequestedAt: round.submittedAt }, now) : null;

  const send = (designs: { id: string; version: number }[]) =>
    forward.mutate(
      { roundId, designs },
      {
        onSuccess: (result) => setOutcomes(result.outcomes),
        onError: (error) => {
          // Không rõ kết quả: không gửi lại; hook đã tải lại lượt và báo.
          if (isUncertainOutcome(error)) setOutcomes(null);
          else toast.error(designReviewErrorMessage(error));
        },
      },
    );

  return (
    <div className="surface-soft surface-compact">
      {/* What the Sale saw in a design is often said to the customer next: one press from here */}
      <RelatedConversationLink target={{ kind: "CUSTOMER", id: round.customerId }} />
      <div inert={forward.isPending || giveBack.pending}>
        <ObjectHeader
          name={round.projectName}
          status={
            open
              ? { tone: "PENDING_APPROVAL", label: DESIGN_ROUND_LABELS.statusOpen }
              : {
                  tone: "CLOSED",
                  // Lượt còn mở là đang ở Điều phối: phần của Sale đã xong, chưa phải "Đã đóng"
                  label: round.closedAt
                    ? DESIGN_ROUND_LABELS.statusClosed
                    : DESIGN_ROUND_LABELS.statusDecided,
                }
          }
          // Whose round, since when, and the wording the customer agreed to: all there is besides the designs below
          meta={
            <>
              <CustomerName
                id={round.customerId}
                name={round.customerName}
                className="text-ink-primary font-medium"
              />
              <span className="tabular-nums">
                {S.sentAt} {formatDateTime(round.submittedAt)}
                {waited && ` · ${waited}`}
              </span>
              {round.imageRightsTerms && (
                <span title={S.imageRightsTerms(round.imageRightsTerms)}>{S.imageRights}</span>
              )}
            </>
          }
          actions={
            open && canForward ? (
              <Button
                size="sm"
                className={OBJECT_ACTION_CLASS}
                disabled={batch.length === 0}
                onClick={() => send(batch)}
              >
                {forward.isPending ? S.forwarding : `${S.forwardAll} (${batch.length})`}
              </Button>
            ) : undefined
          }
        />
        {rest > 0 && (
          <p className="text-ink-secondary mb-3 text-[0.8125rem]">
            {S.batchRest(SALES_FORWARD_BATCH_MAX, rest)}
          </p>
        )}
        {outcomes && <SalesForwardResult result={outcomes} round={round} />}
        <SalesDesignsPanel
          designs={round.designs}
          progress={salesProgressText(round)}
          can={can}
          busy={forward.isPending}
          onForward={(id, version) => send([{ id, version }])}
          onReturn={giveBack.open}
          onRefreshPreview={() => void query.refetch()}
        />
      </div>
      {giveBack.dialog}
    </div>
  );
}

/** Lượt của Sale cần `design-sales-reviews:READ`; chuyển duyệt cần APPROVE (BE `DesignSalesReviewController`). */
export function SalesReviewDetail({ roundId }: { roundId: string }) {
  return (
    <PermissionBoundary permissions={[DESIGN_SALES_REVIEW_PERMISSIONS.read]}>
      <SalesReviewDetailContent roundId={roundId} />
    </PermissionBoundary>
  );
}
