"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { FREIGHT_OVERRUN_LABELS as L } from "@/constants/labels-freight";
import { FREIGHT_OVERRUN_PERMISSIONS, SHIPMENT_PERMISSIONS } from "@/constants/permissions";
import { FREIGHT_OVERRUN_REVIEW_STATUS } from "@/constants/statuses";

import { useAuthStore } from "@/lib/auth/auth-store";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { Notice } from "@/components/shared/Notice";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { allowedFreightOverrunActions } from "../lifecycle";
import { useFreightOverrunReview } from "../queries";
import { isRequestedBy } from "../selectors";
import { FREIGHT_OVERRUN_COPY } from "./copy";
import { FreightOverrunActions } from "./FreightOverrunActions";
import { FreightOverrunOutcomePanels, FreightOverrunRequestPanels } from "./FreightOverrunFacts";
import { FreightOverrunStatusDot } from "./FreightOverrunStatusDot";

const D = L.detail;

function FreightOverrunDetailContent({ id }: { id: string }) {
  // UI-only — Backend phải re-check (fulfillment-freight-overruns:READ / APPROVE, bốn mắt VC-12)
  const canRead = useCan(FREIGHT_OVERRUN_PERMISSIONS.read);
  const can = usePermissionChecker();
  // Màn chuyến xe là của kho (`fulfillment-shipments:VIEW_PAGE`); người duyệt không có quyền đó thì không hiện link
  const canOpenLoad = useCan(SHIPMENT_PERMISSIONS.viewPage);
  const userId = useAuthStore((s) => s.user?.userId ?? null);
  const query = useFreightOverrunReview(id, { enabled: canRead });
  const review = query.data;
  useBreadcrumbLabel(id, review?.loadCode);
  const back = { href: ADMIN_ROUTES.freightOverruns.list };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={FREIGHT_OVERRUN_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={FREIGHT_OVERRUN_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (!review) return <PageSkeleton variant="detail" />;
  const requestedByMe = isRequestedBy(review, userId);
  const actions = allowedFreightOverrunActions(review.status, can, { requestedByMe });

  return (
    <div className="surface-soft surface-compact space-y-5">
      <ObjectHeader
        name={D.title(review.loadCode)}
        status={<FreightOverrunStatusDot status={review.status} />}
        meta={
          canOpenLoad ? (
            <Link
              href={ADMIN_ROUTES.loads.detail(review.loadId)}
              className="text-accent-text hover:underline"
            >
              {D.openLoad}
            </Link>
          ) : undefined
        }
        actions={<FreightOverrunActions review={review} actions={actions} />}
      />
      {requestedByMe &&
        actions.length === 0 &&
        review.status === FREIGHT_OVERRUN_REVIEW_STATUS.REQUESTED && (
          <Notice tone="info">{D.selfRequest}</Notice>
        )}
      <FreightOverrunRequestPanels review={review} />
      <FreightOverrunOutcomePanels review={review} />
    </div>
  );
}

/** Chi tiết một yêu cầu duyệt giá xe vượt ngân sách (VC-12): Quản lý kinh doanh duyệt / từ chối, người gửi không tự duyệt. */
export function FreightOverrunDetail({ id }: { id: string }) {
  return (
    <PermissionBoundary permissions={[FREIGHT_OVERRUN_PERMISSIONS.read]}>
      <FreightOverrunDetailContent id={id} />
    </PermissionBoundary>
  );
}
