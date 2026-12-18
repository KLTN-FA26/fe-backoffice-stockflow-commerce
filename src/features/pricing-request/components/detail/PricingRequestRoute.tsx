"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import {
  PRICING_REQUEST_DETAIL_LABELS as D,
  PRICING_REQUEST_STATUS_LABELS,
  ROUTE_CAUSE_LABELS,
} from "@/constants/labels-pricing-request";
import { formatDateTime } from "@/lib/format";

import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";

import { requestLabel } from "../../selectors";

import type { PricingRequest } from "../../types";

const LINK = "text-accent-text font-medium hover:underline";

/** Phương án đã khoá (kho, ai khoá, lý do) — Sale thấy kho xuất, không thấy xưởng — và các bản của yêu cầu. */
export function PricingRequestRoute({ request }: { request: PricingRequest }) {
  const route = request.route;
  return (
    <>
      {route && (
        <DetailPanel title={D.routeTitle}>
          <FactGrid>
            <Fact label={D.col.warehouse}>{route.warehouse.name}</Fact>
            <Fact label={D.col.cause}>{ROUTE_CAUSE_LABELS[route.cause]}</Fact>
            <Fact label={D.col.lockedBy}>
              {route.lockedBy.name}
              <span className="text-ink-tertiary block font-normal">
                {formatDateTime(route.lockedAt)}
              </span>
            </Fact>
            <Fact label={D.col.routeNo}>{route.routeNo}</Fact>
          </FactGrid>
        </DetailPanel>
      )}
      {request.revisions.length > 1 && (
        <DetailPanel title={D.revisionsTitle} count={request.revisions.length}>
          <ul className="space-y-1 text-sm">
            {request.revisions.map((revision) => (
              <li key={revision.id} className="flex gap-3">
                {revision.id === request.id ? (
                  <span className="font-medium">
                    {requestLabel({ ...request, revisionNo: revision.revisionNo })}
                  </span>
                ) : (
                  <Link className={LINK} href={ADMIN_ROUTES.pricingRequests.detail(revision.id)}>
                    {requestLabel({ ...request, revisionNo: revision.revisionNo })}
                  </Link>
                )}
                <span className="text-ink-secondary">
                  {PRICING_REQUEST_STATUS_LABELS[revision.status]}
                </span>
                <span className="text-ink-tertiary">{formatDateTime(revision.confirmedAt)}</span>
              </li>
            ))}
          </ul>
        </DetailPanel>
      )}
    </>
  );
}
