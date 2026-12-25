"use client";

import { ADMIN_ROUTES, CHAT_PERMISSIONS, PRICING_REQUEST_PERMISSIONS } from "@/constants";
import { PRICING_REQUEST_DETAIL_LABELS as D } from "@/constants/labels-pricing-request";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ProjectConversationAction } from "@/components/backoffice/ProjectConversationAction";
import { Notice } from "@/components/shared/Notice";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { pricingRequestActions } from "../../lifecycle";
import { usePricingRequest } from "../../queries";
import { requestLabel } from "../../selectors";
import { PRICING_REQUEST_COPY } from "../copy";
import { PricingRequestStatusTag } from "../PricingRequestTags";
import { PricingRequestActions } from "./PricingRequestActions";
import { PricingRequestFacts } from "./PricingRequestFacts";
import { PricingRequestBatches } from "./PricingRequestBatches";
import { PricingRequestLines } from "./PricingRequestLines";
import { PricingRequestRevisions } from "./PricingRequestRevisions";

function DetailContent({ id }: { id: string }) {
  const can = usePermissionChecker();
  const canRead = can(PRICING_REQUEST_PERMISSIONS.read);
  const query = usePricingRequest(id, { enabled: canRead });
  const request = query.data;
  useBreadcrumbLabel(id, request ? requestLabel(request) : undefined);
  const back = { href: ADMIN_ROUTES.pricingRequests.list };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={PRICING_REQUEST_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={PRICING_REQUEST_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (!request) return <PageSkeleton variant="detail" />;
  return (
    // Object page (backoffice-erp-ui B10, like the order page): header (number, status, customer, one primary action) →
    // profile frame with the progress strip → lines table → batches → revisions.
    <div className="surface-soft surface-compact space-y-5">
      <ObjectHeader
        name={requestLabel(request)}
        status={<PricingRequestStatusTag status={request.status} />}
        meta={
          <CustomerName
            id={request.customerId}
            name={request.customerName}
            code={request.customerCode}
            className="text-ink-secondary"
          />
        }
        actions={
          <PricingRequestActions
            request={request}
            actions={pricingRequestActions(request, can)}
            chat={
              request.projectId && can(CHAT_PERMISSIONS.create) && can(CHAT_PERMISSIONS.read) ? (
                <ProjectConversationAction
                  customerId={request.customerId}
                  projectId={request.projectId}
                  asMenuItem
                />
              ) : undefined
            }
          />
        }
      />
      {/* The coordinator's (or the accountant's) return reason, as the revision form shows it: a notice, not a footnote. */}
      {request.status === "RETURNED" && request.returned && (
        <Notice tone="warning">
          {D.returned(request.returned.by.name, request.returned.reason)}
        </Notice>
      )}
      <PricingRequestFacts request={request} />
      <PricingRequestLines request={request} />
      <PricingRequestBatches request={request} />
      <PricingRequestRevisions request={request} />
    </div>
  );
}

/** Chi tiết yêu cầu xin giá (HOP-DONG-API §2.2): mọi vai trò có `sales-pricing-requests:READ`; không có xưởng nào. */
export function PricingRequestDetail({ id }: { id: string }) {
  return (
    <PermissionBoundary permissions={[PRICING_REQUEST_PERMISSIONS.viewPage]}>
      <DetailContent id={id} />
    </PermissionBoundary>
  );
}
