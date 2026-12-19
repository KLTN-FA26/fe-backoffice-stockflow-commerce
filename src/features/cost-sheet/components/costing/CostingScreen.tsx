"use client";

import { ADMIN_ROUTES, COST_SHEET_PERMISSIONS, PRICING_ROUTE_PERMISSIONS } from "@/constants";
import { useState } from "react";
import { Undo2 } from "lucide-react";

import { COSTED_STATUSES, COSTING_LABELS as L } from "@/constants/labels-cost-pricing";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import { costingActions } from "../../lifecycle";
import { useCostingFacts } from "../../queries";
import { COSTING_COPY, PricingRequestStatusTag } from "../shared";
import { CostEntryForm } from "./CostEntryForm";
import { CostingFactsPanel } from "./CostingFactsPanel";
import { EnteredCosts } from "./EnteredCosts";
import { ReturnToSalesDialog } from "./ReturnToSalesDialog";

import type { PricingRequestStatus } from "@/constants/quote-costing";

const isCosted = (status: PricingRequestStatus) =>
  COSTED_STATUSES.some((costed) => costed === status);

function CostingScreenContent({ pricingRequestId }: { pricingRequestId: string }) {
  // UI only — the BE re-checks production-pricing-routes:READ (facts), sales-cost-sheets:CREATE / READ and the
  // request's state (HOP-DONG-API §4.1-4.3, §2.8)
  const can = usePermissionChecker();
  const canReadCosts = useCan(COST_SHEET_PERMISSIONS.read);
  const query = useCostingFacts(pricingRequestId);
  const [returning, setReturning] = useState(false);
  const facts = query.data;
  useBreadcrumbLabel(pricingRequestId, facts?.requestNumber);
  const back = { href: ADMIN_ROUTES.costSheets.list };
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={COSTING_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (!facts) return <PageSkeleton variant="detail" />;
  const actions = costingActions(facts.status, can);

  return (
    <div className="surface-soft surface-compact space-y-5">
      <ObjectHeader
        name={facts.requestNumber}
        statusInline
        status={<PricingRequestStatusTag status={facts.status} />}
        meta={<span>{facts.customer.name}</span>}
        actions={
          actions.includes("returnToSales") && (
            <Button type="button" variant="outline" onClick={() => setReturning(true)}>
              <Undo2 className="size-4" aria-hidden />
              {L.entry.returnToSales}
            </Button>
          )
        }
      />
      <CostingFactsPanel facts={facts} />
      {actions.includes("enterCosts") && <CostEntryForm key={facts.version} facts={facts} />}
      {canReadCosts && isCosted(facts.status) && (
        <EnteredCosts pricingRequestId={facts.pricingRequestId} />
      )}
      {returning && <ReturnToSalesDialog facts={facts} onClose={() => setReturning(false)} />}
    </div>
  );
}

/**
 * Nhập giá vốn of one pricing request (decision 18/12/2026, HOP-DONG-API §4): the read-only "Thông số tính giá" with its
 * copy button, then - while it waits for a cost and the user is the Accountant - one unit cost per line and "Trả lại
 * Sale"; once costed, the costs entered. The queue of requests waiting for a cost is the pricing request list
 * (`GET /pricing-requests?step=COSTING`), owned by that feature.
 */
export function CostingScreen({ pricingRequestId }: { pricingRequestId: string }) {
  return (
    <PermissionBoundary permissions={[PRICING_ROUTE_PERMISSIONS.read]}>
      <CostingScreenContent pricingRequestId={pricingRequestId} />
    </PermissionBoundary>
  );
}
