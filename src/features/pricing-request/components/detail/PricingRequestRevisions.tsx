"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { PRICING_REQUEST_DETAIL_LABELS as D } from "@/constants/labels-pricing-request";
import { formatDateTime } from "@/lib/format";

import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { CELL } from "@/components/shared/column-helpers";

import { requestLabel } from "../../selectors";
import { PricingRequestStatusTag } from "../PricingRequestTags";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PricingRequest } from "../../types";

const MONO = "font-[family-name:var(--font-mono)]";

type Revision = PricingRequest["revisions"][number];

/** Các bản của yêu cầu: bản đang xem in đậm, bản khác là link sang bản đó. */
function revisionColumns(request: PricingRequest): ColumnDef<Revision>[] {
  const label = (revision: Revision) =>
    requestLabel({ ...request, revisionNo: revision.revisionNo });
  return [
    {
      key: "revision",
      header: D.col.revision,
      cell: (revision) =>
        revision.id === request.id ? (
          <span className={`${CELL.name} ${MONO}`}>{label(revision)}</span>
        ) : (
          <Link className={CELL.code} href={ADMIN_ROUTES.pricingRequests.detail(revision.id)}>
            {label(revision)}
          </Link>
        ),
    },
    {
      key: "status",
      header: D.col.status,
      cell: (revision) => <PricingRequestStatusTag status={revision.status} />,
    },
    {
      key: "confirmedAt",
      header: D.col.confirmedAt,
      cell: (revision) => <span className={CELL.date}>{formatDateTime(revision.confirmedAt)}</span>,
    },
  ];
}

/** Các bản của yêu cầu (chuỗi sửa), chỉ khi có hơn một bản. */
export function PricingRequestRevisions({ request }: { request: PricingRequest }) {
  if (request.revisions.length <= 1) return null;
  return (
    <DetailSection title={`${D.revisionsTitle} (${request.revisions.length})`} bare>
      <DataTable
        data={request.revisions}
        columns={revisionColumns(request)}
        rowKey={(revision) => revision.id}
        dense
      />
    </DetailSection>
  );
}
