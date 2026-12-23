"use client";

import { ADMIN_ROUTES, COST_SHEET_PERMISSIONS, PRICING_ROUTE_PERMISSIONS } from "@/constants";
import { useState } from "react";
import { Undo2 } from "lucide-react";

import { COSTED_STATUSES, COSTING_LABELS as L } from "@/constants/labels-cost-pricing";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { costingActions } from "../../lifecycle";
import { useCostingFacts } from "../../queries";
import { COSTING_COPY, PricingRequestStatusTag } from "../shared";
import { CopyFactsButton } from "./CopyFactsButton";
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
  const entering = actions.includes("enterCosts");
  const giveBack = actions.includes("returnToSales") ? (
    <ActionTrigger
      key="return"
      icon={Undo2}
      label={L.entry.returnToSales}
      danger
      onClick={() => setReturning(true)}
    />
  ) : null;

  return (
    // Object page like the pricing request's: header (number, status, customer, the copy and "Trả lại Sale"), the facts,
    // then the entry form with its bottom bar, or the costs once entered.
    <div className={`surface-soft surface-compact space-y-5 ${entering ? "pb-24" : ""}`}>
      <ObjectHeader
        name={facts.requestNumber}
        status={<PricingRequestStatusTag status={facts.status} />}
        // The customer once by name; the code stays secondary in the facts frame (no repeat).
        meta={facts.customer.name ? <span>{facts.customer.name}</span> : undefined}
        actions={
          // The page's one primary is "Lưu giá vốn" in the bottom bar: the copy and the give-back sit in the menu.
          <ObjectActions hasMenu menuLabel={L.entry.more}>
            <CopyFactsButton text={facts.copyText} />
            {giveBack}
          </ObjectActions>
        }
      />
      <CostingFactsPanel facts={facts} />
      {entering && <CostEntryForm key={facts.version} facts={facts} />}
      {canReadCosts && isCosted(facts.status) && (
        <EnteredCosts pricingRequestId={facts.pricingRequestId} />
      )}
      {returning && <ReturnToSalesDialog facts={facts} onClose={() => setReturning(false)} />}
    </div>
  );
}

/**
 * Nhập giá vốn of one pricing request (decision 18/12/2026, HOP-DONG-API §4): the read-only "Thông số tính giá" with its
 * copy action, then - while it waits for a cost and the user is the Accountant - one unit cost per line and "Trả lại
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
