"use client";

import { ADMIN_ROUTES, COST_SHEET_PERMISSIONS } from "@/constants";
import { Inbox } from "lucide-react";

import { QUOTE_REQUEST_COSTING_LABELS as Q } from "@/constants/labels-cost-request";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { useQuoteRequestEntries } from "../../queries";
import { COST_REQUEST_COPY } from "../shared";
import { SkuCostCard } from "./SkuCostCard";

function QuoteRequestCostingContent({ quoteRequestId }: { quoteRequestId: string }) {
  // The page reads costs: sales-cost-sheets:READ; saving needs CREATE (the Accountant)
  const canRead = useCan(COST_SHEET_PERMISSIONS.read);
  const query = useQuoteRequestEntries(quoteRequestId, canRead);
  const back = { href: ADMIN_ROUTES.costRequests.list, label: Q.back };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={COST_REQUEST_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={COST_REQUEST_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending) return <PageSkeleton variant="detail" />;

  return (
    <div className="surface-soft surface-compact space-y-5">
      <h1 className="sr-only">{Q.pageTitle}</h1>
      {query.data.length === 0 ? (
        <EmptyState icon={<Inbox className="size-8" />} title={Q.empty} />
      ) : (
        query.data.map((entry) => <SkuCostCard key={entry.request.id} entry={entry} />)
      )}
    </div>
  );
}

/** Every SKU a quote request waits a cost for (T3b), one form and one "Lưu" each. */
export function QuoteRequestCosting({ quoteRequestId }: { quoteRequestId: string }) {
  return (
    <PermissionBoundary permissions={[COST_SHEET_PERMISSIONS.create]}>
      <QuoteRequestCostingContent quoteRequestId={quoteRequestId} />
    </PermissionBoundary>
  );
}
