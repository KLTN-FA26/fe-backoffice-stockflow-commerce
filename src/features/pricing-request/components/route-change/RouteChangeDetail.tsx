"use client";

import Link from "next/link";

import { ADMIN_ROUTES, ROUTE_CHANGE_PERMISSIONS } from "@/constants";
import { ROUTE_CHANGE_LABELS as C } from "@/constants/labels-pricing-request-form";
import { formatDate, formatDateTime, formatVND } from "@/lib/format";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { EMPTY_CELL, textCell } from "@/components/shared/column-helpers";

import { useRouteChange } from "../../queries";
import { RouteChangeStatusTag } from "../PricingRequestTags";
import { RouteChangeActions } from "./RouteChangeActions";
import { ROUTE_CHANGE_COPY } from "./RouteChangeList";
import { routeChangeSummary } from "./route-change-text";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { RouteChange } from "../../types";

type Line = RouteChange["lines"][number];
const money = (value: number | null | undefined) => (value == null ? EMPTY_CELL : formatVND(value));
const COLUMNS: ColumnDef<Line>[] = [
  textCell<Line>("sku", C.col.sku, (line) => line.sku),
  textCell<Line>("from", C.col.from, (line) => line.fromProducer.name),
  textCell<Line>("to", C.col.to, (line) => line.toProducer?.name ?? C.unchanged),
  textCell<Line>("current", C.col.currentCost, (line) => money(line.currentUnitCost)),
  textCell<Line>("proposed", C.col.proposedCost, (line) => money(line.proposedUnitCost)),
];

function DetailContent({ id }: { id: string }) {
  const can = usePermissionChecker();
  const canRead = can(ROUTE_CHANGE_PERMISSIONS.read);
  const query = useRouteChange(id, { enabled: canRead });
  const change = query.data;
  useBreadcrumbLabel(id, change?.requestNumber);
  const back = { href: ADMIN_ROUTES.routeChanges.list };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={ROUTE_CHANGE_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={ROUTE_CHANGE_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (!change) return <PageSkeleton variant="detail" />;
  return (
    <div className="surface-soft surface-compact space-y-5">
      <ObjectHeader
        name={`${C.pageTitle} ${change.requestNumber}`}
        status={<RouteChangeStatusTag status={change.status} />}
        meta={<span>{routeChangeSummary(change)}</span>}
        actions={<RouteChangeActions change={change} />}
      />
      <DetailPanel title={C.pageTitle}>
        <FactGrid>
          <Fact label={C.facts.request}>
            <Link
              className="text-accent-text font-medium hover:underline"
              href={ADMIN_ROUTES.pricingRequests.detail(change.pricingRequestId)}
            >
              {change.requestNumber}
            </Link>
          </Fact>
          {change.orderNumber && <Fact label={C.facts.order}>{change.orderNumber}</Fact>}
          <Fact label={C.facts.requestedBy}>
            {change.requestedBy.name}
            <span className="text-ink-tertiary block font-normal">
              {formatDateTime(change.requestedAt)}
            </span>
          </Fact>
          {change.costedBy && <Fact label={C.facts.costedBy}>{change.costedBy.name}</Fact>}
          {change.costRose != null && (
            <Fact label={C.col.costRose}>{change.costRose ? C.rose : C.notRose}</Fact>
          )}
          {change.costValidUntil && (
            <Fact label={C.facts.validUntil}>{formatDate(change.costValidUntil)}</Fact>
          )}
          {change.decidedBy && <Fact label={C.facts.decidedBy}>{change.decidedBy.name}</Fact>}
          {change.appliedRouteNo != null && (
            <Fact label={C.facts.appliedRoute}>{change.appliedRouteNo}</Fact>
          )}
        </FactGrid>
        <p className="text-ink-secondary mt-3 text-sm">{change.reason}</p>
        {change.costNote && <p className="text-ink-secondary mt-1 text-sm">{change.costNote}</p>}
      </DetailPanel>
      <DetailPanel title={C.col.change} count={change.lines.length} flush>
        <DataTable data={change.lines} columns={COLUMNS} rowKey={(line) => line.lineId} dense />
      </DetailPanel>
    </div>
  );
}

export function RouteChangeDetail({ id }: { id: string }) {
  return (
    <PermissionBoundary permissions={[ROUTE_CHANGE_PERMISSIONS.viewPage]}>
      <DetailContent id={id} />
    </PermissionBoundary>
  );
}
