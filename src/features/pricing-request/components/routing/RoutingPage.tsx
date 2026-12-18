"use client";

import { ADMIN_ROUTES, PRICING_REQUEST_PERMISSIONS, PRICING_ROUTE_PERMISSIONS } from "@/constants";
import { PRICING_ROUTE_LABELS as R } from "@/constants/labels-pricing-request-form";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { pricingRequestActions } from "../../lifecycle";
import { usePricingRequest, useRoutingView } from "../../queries";
import { requestLabel } from "../../selectors";
import { PRICING_REQUEST_COPY } from "../copy";
import { PricingRequestActions } from "../detail/PricingRequestActions";
import { PricingRequestLines } from "../detail/PricingRequestLines";
import { PricingRequestStrip } from "../detail/PricingRequestStrip";
import { PricingRequestStatusTag } from "../PricingRequestTags";
import { RoutingForm } from "./RoutingForm";

function RoutingContent({ id }: { id: string }) {
  const can = usePermissionChecker();
  const canRead = can(PRICING_ROUTE_PERMISSIONS.read) && can(PRICING_REQUEST_PERMISSIONS.read);
  const request = usePricingRequest(id, { enabled: canRead });
  const actions = request.data ? pricingRequestActions(request.data, can) : [];
  const editable = actions.includes("LOCK_ROUTE") || actions.includes("CORRECT_ROUTE");
  const view = useRoutingView(id, canRead && editable);
  useBreadcrumbLabel(id, request.data ? requestLabel(request.data) : undefined);
  const back = { href: ADMIN_ROUTES.pricingRoutes.list };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={PRICING_REQUEST_COPY} back={back} />;
  const error = request.error ?? view.error;
  if (error)
    return (
      <LoadErrorState
        error={error}
        copy={PRICING_REQUEST_COPY}
        back={back}
        onRetry={() => void request.refetch()}
      />
    );
  if (!request.data || (editable && !view.data)) return <PageSkeleton variant="detail" />;
  const side = actions.filter((action) => action === "RETURN_ROUTING");
  return (
    <div className="surface-soft surface-compact space-y-5">
      <ObjectHeader
        name={`${R.pageTitle} ${requestLabel(request.data)}`}
        status={<PricingRequestStatusTag status={request.data.status} />}
        meta={<span>{request.data.customerName}</span>}
        actions={<PricingRequestActions request={request.data} actions={side} />}
      />
      <PricingRequestStrip request={request.data} />
      {editable && view.data ? (
        <RoutingForm id={id} view={view.data} />
      ) : (
        <PricingRequestLines request={request.data} showProducer />
      )}
    </div>
  );
}

/** Màn khoá phương án của Điều phối SX (HOP-DONG-API §3): `production-pricing-routes:VIEW_PAGE`. */
export function RoutingPage({ id }: { id: string }) {
  return (
    <PermissionBoundary permissions={[PRICING_ROUTE_PERMISSIONS.viewPage]}>
      <RoutingContent id={id} />
    </PermissionBoundary>
  );
}
