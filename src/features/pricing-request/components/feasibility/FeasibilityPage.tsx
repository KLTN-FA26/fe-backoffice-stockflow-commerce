"use client";

import { ADMIN_ROUTES, PRICING_REQUEST_PERMISSIONS, PRICING_ROUTE_PERMISSIONS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { useCostingFacts } from "@/features/cost-sheet";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { pricingRequestActions } from "../../lifecycle";
import { usePricingRequest } from "../../queries";
import { requestLabel } from "../../selectors";
import { PRICING_REQUEST_COPY } from "../copy";
import { PricingRequestActions } from "../detail/PricingRequestActions";
import { PricingRequestBatches } from "../detail/PricingRequestBatches";
import { PricingRequestFacts } from "../detail/PricingRequestFacts";
import { PricingRequestLines } from "../detail/PricingRequestLines";
import { PricingRequestStatusTag } from "../PricingRequestTags";
import { FeasibilityForm } from "./FeasibilityForm";
import { FeasibilityWarehouses } from "./FeasibilityWarehouses";

function FeasibilityContent({ id }: { id: string }) {
  const can = usePermissionChecker();
  const canRead = can(PRICING_ROUTE_PERMISSIONS.read) && can(PRICING_REQUEST_PERMISSIONS.read);
  const query = usePricingRequest(id, { enabled: canRead });
  // §3: the coordinator may read who can print before confirming (the costing facts, readable in every status)
  const facts = useCostingFacts(id, canRead);
  const request = query.data;
  useBreadcrumbLabel(id, request ? requestLabel(request) : undefined);
  const back = { href: ADMIN_ROUTES.pricingRoutes.list };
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
  const actions = pricingRequestActions(request, can);
  const confirming = actions.includes("CONFIRM_FEASIBILITY");
  // The confirmation is the form's own button; the header keeps only "Trả lại Sale".
  const side = actions.filter((action) => action === "RETURN_ROUTING");
  return (
    <div className={`surface-soft surface-compact space-y-5 ${confirming ? "pb-24" : ""}`}>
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
        actions={<PricingRequestActions request={request} actions={side} />}
      />
      <PricingRequestFacts request={request} />
      <PricingRequestLines request={request} />
      <PricingRequestBatches request={request} />
      {facts.data && <FeasibilityWarehouses lines={facts.data.lines} />}
      {confirming && <FeasibilityForm request={request} />}
    </div>
  );
}

/**
 * "Xác nhận đáp ứng" của Điều phối SX (HOP-DONG-API §3, chốt 20/12): đọc dòng hàng, đợt và ngày giao, xem kho nào in
 * được, rồi "Đáp ứng được" (ghi chú tùy chọn) hoặc "Trả lại Sale". Không chọn kho, không chọn xưởng.
 */
export function FeasibilityPage({ id }: { id: string }) {
  return (
    <PermissionBoundary permissions={[PRICING_ROUTE_PERMISSIONS.viewPage]}>
      <FeasibilityContent id={id} />
    </PermissionBoundary>
  );
}
