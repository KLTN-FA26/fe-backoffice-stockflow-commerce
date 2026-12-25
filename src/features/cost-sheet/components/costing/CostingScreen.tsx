"use client";

import { ADMIN_ROUTES, COST_SHEET_PERMISSIONS, PRICING_ROUTE_PERMISSIONS } from "@/constants";
import { useState } from "react";
import { Undo2 } from "lucide-react";

import { COSTED_STATUSES, COSTING_LABELS as L } from "@/constants/labels-cost-pricing";
import { useDecidedHere } from "@/hooks/use-decided-here";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { costingActions } from "../../lifecycle";
import { useCostingFacts } from "../../queries";
import { COSTING_COPY, PricingRequestStatusTag } from "../shared";
import { CopyFactsButton } from "./CopyFactsButton";
import { CostEntryForm } from "./CostEntryForm";
import { CostingDoneStrip } from "./CostingDoneStrip";
import { CostingFactsDetail } from "./CostingFactsDetail";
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
  const actions = facts ? costingActions(facts.status, can) : [];
  const entering = actions.includes("enterCosts");
  const decidedHere = useDecidedHere(entering);
  useBreadcrumbLabel(pricingRequestId, facts?.requestNumber);
  const back = { href: ADMIN_ROUTES.pricingRequests.awaitingCost };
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
    // Object page like the pricing request's: header (number, status, customer, the copy with "Trả lại Sale" behind it), the
    // frame, then what the page is for in the first screen: the entry form with its bottom bar, or the costs once entered.
    // Batches, warehouses and each line's print facts are what the copy carries out; they follow, to be looked up.
    <div className={`surface-soft surface-compact space-y-5 ${entering ? "pb-24" : ""}`}>
      <ObjectHeader
        name={facts.requestNumber}
        status={<PricingRequestStatusTag status={facts.status} />}
        meta={
          <CustomerName
            id={facts.customer.id}
            name={facts.customer.name}
            code={facts.customer.code}
            className="text-ink-secondary"
          />
        }
        actions={
          // The page's one primary is "Lưu giá vốn" in the bottom bar: the copy, the first step of pricing outside the
          // system, is an outline button, and the give-back sits behind it.
          <ObjectActions
            split
            quiet
            primary={<CopyFactsButton text={facts.copyText} />}
            hasMenu={giveBack !== null}
            menuLabel={L.entry.more}
          >
            {giveBack}
          </ObjectActions>
        }
      />
      {decidedHere && <CostingDoneStrip facts={facts} />}
      <CostingFactsPanel facts={facts} />
      {entering && <CostEntryForm key={facts.version} facts={facts} />}
      {canReadCosts && isCosted(facts.status) && (
        <EnteredCosts pricingRequestId={facts.pricingRequestId} />
      )}
      <CostingFactsDetail facts={facts} />
      {returning && <ReturnToSalesDialog facts={facts} onClose={() => setReturning(false)} />}
    </div>
  );
}

/**
 * Nhập giá vốn of one pricing request (decision 18/12/2026, HOP-DONG-API §4): the read-only "Thông số tính giá" with its
 * copy action, then - while it waits for a cost and the user is the Accountant - one unit cost per line and "Trả lại
 * Sale"; once costed, the costs entered. The queue of requests waiting for a cost is the pricing request list
 * (`GET /pricing-requests?step=COSTING`), owned by that feature; this page only opens the next one of it.
 */
export function CostingScreen({ pricingRequestId }: { pricingRequestId: string }) {
  return (
    <PermissionBoundary permissions={[PRICING_ROUTE_PERMISSIONS.read]}>
      <CostingScreenContent key={pricingRequestId} pricingRequestId={pricingRequestId} />
    </PermissionBoundary>
  );
}
