"use client";

import { ADMIN_ROUTES, COST_SHEET_PERMISSIONS, PRICING_REQUEST_PERMISSIONS } from "@/constants";
import { useState } from "react";
import Link from "next/link";

import { COMPARISON_LABELS, COST_SHEET_DETAIL_LABELS as D } from "@/constants/labels-cost-sheet";
import { COST_SHEET_CLOSED_STATUS } from "@/constants/quote-costing";
import { usePermissionChecker, useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { DetailSection } from "@/components/shared/DetailSection";
import { MoreToggle } from "@/components/shared/MoreToggle";
import { ObjectHeader, rowFillSpans } from "@/components/shared/ObjectPage";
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

import type { ReactNode } from "react";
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
  // The facts after the cost (which fill one row of four): spread so the last row is full, never one cell alone.
  const rest: [string, string, ReactNode][] = [
    ...(sheet.pricingRequestNumber
      ? ([
          [
            "request",
            D.facts.pricingRequest,
            sheet.pricingRequestId ? (
              <PermittedLink
                key="request"
                permission={PRICING_REQUEST_PERMISSIONS.viewPage}
                href={ADMIN_ROUTES.pricingRequests.detail(sheet.pricingRequestId)}
                className={`${MONO} text-accent-text font-medium hover:underline`}
                plainClassName={MONO}
              >
                {sheet.pricingRequestNumber}
              </PermittedLink>
            ) : (
              <span key="request" className={MONO}>
                {sheet.pricingRequestNumber}
              </span>
            ),
          ],
        ] as [string, string, ReactNode][])
      : []),
    ["type", D.facts.productType, sheet.productType?.name ?? DASH],
    [
      "validity",
      D.facts.validity,
      `${formatDate(sheet.validFrom)} – ${formatDate(sheet.validUntil)}`,
    ],
    [
      "origin",
      D.facts.origin,
      <>
        {costOriginLabel(sheet.origin)}
        {sheet.sourceSheet && (
          <>
            {" · "}
            {/* The source sheet's page: every reader of this page may open it, and it names its own request. */}
            <Link
              href={ADMIN_ROUTES.costSheets.detail(sheet.sourceSheet.id)}
              className={`${MONO} text-accent-text font-medium hover:underline`}
            >
              {sheet.sourceSheet.pricingRequestNumber ?? sheet.sourceSheet.sku ?? D.facts.source}
            </Link>
          </>
        )}
      </>,
    ],
    [
      "enteredBy",
      D.facts.enteredBy,
      <>
        {sheet.enteredByName ?? D.system}
        <span className={`${NOTE} block font-normal`}>{formatDateTime(sheet.enteredAt)}</span>
      </>,
    ],
  ];
  const spans = rowFillSpans(rest.length);

  return (
    <div className="surface-soft surface-compact space-y-5">
      <ObjectHeader
        name={sheet.sku}
        status={<CostSheetStateTag state={sheet.state} />}
        meta={
          sheet.customerId ? (
            <CustomerName
              id={sheet.customerId}
              name={sheet.customerName}
              className="text-ink-secondary"
            />
          ) : undefined
        }
        actions={<SheetActions sheet={sheet} actions={costSheetActions(sheet, can)} />}
      />
      {sheet.status === "SUPERSEDED" && (
        <p className="text-warning-ink text-xs">{D.supersededNotice}</p>
      )}
      {sheet.status === COST_SHEET_CLOSED_STATUS && <p className={NOTE}>{D.closedNotice}</p>}
      <DetailPanel title={D.costTitle}>
        <FactGrid>
          {single && <SingleCostFacts cost={single} />}
          {rest.map(([key, label, value], index) => (
            <Fact key={key} label={label} span={spans[index]}>
              {value}
            </Fact>
          ))}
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
      {/* A titled section with its toggle beside the title, not a link left alone under the cards. */}
      <DetailSection
        title={`${D.historyTitle} (${sheet.history.length})`}
        bare
        actions={
          <MoreToggle
            label={D.historyMore}
            open={historyOpen}
            onOpenChange={setHistoryOpen}
            controls="cost-sheet-history"
          />
        }
      >
        {historyOpen && (
          <div id="cost-sheet-history">
            <CostSheetHistory history={sheet.history} />
          </div>
        )}
      </DetailSection>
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
