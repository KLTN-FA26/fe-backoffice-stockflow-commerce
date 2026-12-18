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
  salesProgress,
} from "@/features/design-review/sales-selectors";
import { waitingSince } from "@/features/design-review/selectors";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ObjectHeader, ProfileFact, ProfileFrame } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import { REVIEW_ROUNDS_COPY, ROUND_DETAIL_LABELS as L } from "../copy";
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
  const open = round.closedAt == null;
  const progress = salesProgress(round);
  const tabular = (text: string) => <span className="tabular-nums">{text}</span>;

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
      <div inert={forward.isPending || giveBack.pending}>
        <ObjectHeader
          name={round.projectName}
          status={
            open
              ? { tone: "PENDING_APPROVAL", label: DESIGN_ROUND_LABELS.statusOpen }
              : { tone: "CLOSED", label: DESIGN_ROUND_LABELS.statusClosed }
          }
          actions={
            open && canForward ? (
              <Button size="sm" disabled={batch.length === 0} onClick={() => send(batch)}>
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
        <ProfileFrame label={L.profile}>
          <ProfileFact label={L.customer}>
            <CustomerName id={round.customerId} name={round.customerName} />
          </ProfileFact>
          <ProfileFact label={L.submittedAt}>
            {tabular(formatDateTime(round.submittedAt))}
          </ProfileFact>
          <ProfileFact label={L.waiting}>
            {open ? (waitingSince({ reviewRequestedAt: round.submittedAt }, now) ?? "—") : "—"}
          </ProfileFact>
          <ProfileFact label={S.imageRights}>{round.imageRightsTerms ?? "—"}</ProfileFact>
          <ProfileFact label={S.waitingSales}>{tabular(String(progress.waiting))}</ProfileFact>
          <ProfileFact label={S.forwardedCount}>{tabular(String(progress.forwarded))}</ProfileFact>
          <ProfileFact label={S.returnedCount}>{tabular(String(progress.returned))}</ProfileFact>
          <ProfileFact label={S.withdrawnCount}>{tabular(String(progress.withdrawn))}</ProfileFact>
        </ProfileFrame>
        {outcomes && <SalesForwardResult result={outcomes} round={round} />}
        <SalesDesignsPanel
          designs={round.designs}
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
