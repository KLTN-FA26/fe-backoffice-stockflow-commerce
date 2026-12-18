"use client";

import { ADMIN_ROUTES, COST_SHEET_PERMISSIONS } from "@/constants";
import { useState } from "react";
import Link from "next/link";

import { COMPARISON_LABELS, COST_SHEET_DETAIL_LABELS as D } from "@/constants/labels-cost-sheet";
import { COST_SHEET_CLOSED_STATUS } from "@/constants/quote-costing";
import { usePermissionChecker, useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { DetailSection } from "@/components/shared/DetailSection";
import { MoreToggle } from "@/components/shared/MoreToggle";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { costSheetActions } from "../../lifecycle";
import { useCostSheet, useSheetComparison } from "../../queries";
import { costOriginLabel, singleBreakOf } from "../../selectors";
import { COST_SHEET_COPY, CostSheetStateTag, DASH, MONO, NOTE } from "../shared";
import { BreakBandTable } from "./BreakBandTable";
import { ComparisonBlock } from "./ComparisonBlock";
import { OwnBandPanel, SingleCostFacts } from "./CostFacts";
import { CostSheetHistory } from "./CostSheetHistory";
import { SheetActions } from "./SheetActions";

import type { CostSheetCustomerHistorySlot } from "../../types";

interface CostSheetDetailProps {
  id: string;
  /** The customer history card of the SKU's customer (survey C6); nothing without it. */
  customerHistorySlot?: CostSheetCustomerHistorySlot;
}

function CostSheetDetailContent({ id, customerHistorySlot }: CostSheetDetailProps) {
  const canRead = useCan(COST_SHEET_PERMISSIONS.read);
  // UI only — the BE re-checks sales-cost-sheets:CREATE and sales-margin-policies:UPDATE
  const can = usePermissionChecker();
  const query = useCostSheet(id, { enabled: canRead });
  const comparison = useSheetComparison(id, canRead);
  const [historyOpen, setHistoryOpen] = useState(false);
  const sheet = query.data;
  useBreadcrumbLabel(id, sheet?.sku);
  const back = { href: ADMIN_ROUTES.costSheets.list };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={COST_SHEET_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={COST_SHEET_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (!sheet) return <PageSkeleton variant="detail" />;
  const single = singleBreakOf(sheet.breaks);

  return (
    <div className="surface-soft surface-compact space-y-5">
      <ObjectHeader
        name={sheet.sku}
        status={<CostSheetStateTag state={sheet.state} />}
        meta={<span>{sheet.customerName ?? DASH}</span>}
        actions={<SheetActions sheet={sheet} actions={costSheetActions(sheet, can)} />}
      />
      {sheet.status === "SUPERSEDED" && (
        <p className="text-warning text-xs">{D.supersededNotice}</p>
      )}
      {sheet.status === COST_SHEET_CLOSED_STATUS && <p className={NOTE}>{D.closedNotice}</p>}
      <DetailPanel title={D.costTitle}>
        <FactGrid>
          {single && <SingleCostFacts cost={single} />}
          {sheet.pricingRequestNumber && (
            <Fact label={D.facts.pricingRequest}>
              <span className={MONO}>{sheet.pricingRequestNumber}</span>
            </Fact>
          )}
          <Fact label={D.facts.productType}>{sheet.productType?.name ?? DASH}</Fact>
          <Fact label={D.facts.validity}>
            {formatDate(sheet.validFrom)} – {formatDate(sheet.validUntil)}
          </Fact>
          <Fact label={D.facts.origin}>
            {costOriginLabel(sheet.origin)}
            {sheet.sourceSheet && (
              <Link
                href={ADMIN_ROUTES.costSheets.detail(sheet.sourceSheet.id)}
                className={`${MONO} text-accent-text block font-medium hover:underline`}
              >
                {sheet.sourceSheet.sku ?? D.facts.source}
              </Link>
            )}
          </Fact>
          <Fact label={D.facts.enteredBy}>
            {sheet.enteredByName ?? D.system}
            <span className={`${NOTE} block font-normal`}>{formatDateTime(sheet.enteredAt)}</span>
          </Fact>
        </FactGrid>
        {sheet.note && (
          <p className="text-ink-secondary mt-4 text-[0.8125rem] whitespace-pre-line">
            {sheet.note}
          </p>
        )}
      </DetailPanel>
      {!single && (
        <DetailSection title={D.breaksTitle} bare>
          <BreakBandTable breaks={sheet.breaks} />
        </DetailSection>
      )}
      {sheet.override && <OwnBandPanel band={sheet.override} />}
      {customerHistorySlot?.({ customerId: sheet.customerId, skus: [sheet.sku] })}
      {comparison.data && <ComparisonBlock comparison={comparison.data} />}
      {comparison.isError && <p className={NOTE}>{COMPARISON_LABELS.loadFailed}</p>}
      <div className="space-y-2">
        <MoreToggle
          label={D.historyMore}
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          controls="cost-sheet-history"
        />
        {historyOpen && (
          <div id="cost-sheet-history">
            <CostSheetHistory history={sheet.history} />
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * One cost sheet: its cost per piece and band (an old per-SKU sheet: per break, read only), the request it was entered
 * for, the SKU's own band, the comparison, the history.
 */
export function CostSheetDetail({ id, customerHistorySlot }: CostSheetDetailProps) {
  return (
    <PermissionBoundary permissions={[COST_SHEET_PERMISSIONS.viewPage]}>
      <CostSheetDetailContent id={id} customerHistorySlot={customerHistorySlot} />
    </PermissionBoundary>
  );
}
