"use client";

import { ADMIN_ROUTES, COST_SHEET_PERMISSIONS } from "@/constants";
import Link from "next/link";

import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CodeText } from "@/components/shared/CodeText";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { CELL } from "@/components/shared/column-helpers";

import { usePricingCosts } from "../../queries";
import { costOriginLabel } from "../../selectors";
import { NOTE } from "../shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PricingCosts } from "../../types";

const C = COSTING_LABELS.costs;
const vnd = (n: number) => <span className={CELL.number}>{formatMoney(n, "VND")}</span>;

type Line = PricingCosts["lines"][number];
const COLUMNS: ColumnDef<Line>[] = [
  {
    // The cost of a SKU is its sheet: the SKU opens it, as in the cost sheets' list
    key: "sku",
    header: C.sku,
    cell: (l) => (
      <PermittedLink
        permission={COST_SHEET_PERMISSIONS.viewPage}
        href={ADMIN_ROUTES.costSheets.detail(l.costSheetId)}
        className={`${CELL.code} hover:underline`}
        plainClassName={CELL.sku}
      >
        {l.sku}
      </PermittedLink>
    ),
  },
  { key: "unitCost", header: C.unitCost, align: "right", cell: (l) => vnd(l.unitCost) },
  { key: "floor", header: C.floor, align: "right", cell: (l) => vnd(l.floorUnitPrice) },
  { key: "suggested", header: C.suggested, align: "right", cell: (l) => vnd(l.suggestedUnitPrice) },
  {
    key: "validUntil",
    header: C.validUntil,
    cell: (l) => <span className={CELL.date}>{formatDate(l.validUntil)}</span>,
  },
  {
    key: "origin",
    header: C.origin,
    cell: (l) => <span className={CELL.text}>{costOriginLabel(l.origin)}</span>,
  },
];

/**
 * The costs of a COSTED / QUOTED request (`GET …/costs`, `sales-cost-sheets:READ`): per line its cost, floor and
 * suggested price, validity and origin, with a link to its sheet (extension and own band live there).
 */
export function EnteredCosts({ pricingRequestId }: { pricingRequestId: string }) {
  const query = usePricingCosts(pricingRequestId, true);
  if (query.isError) return <p className={NOTE}>{C.loadFailed}</p>;
  if (!query.data) return null;
  const { reusedFrom } = query.data;
  return (
    // A table carries its own frame: the section around it has none (backoffice-erp-ui B14).
    <DetailSection title={`${C.title} (${query.data.lines.length})`} bare>
      {reusedFrom && (
        <p className={`${NOTE} -mt-2 mb-2`}>
          <Link
            href={ADMIN_ROUTES.pricingRequests.costs(reusedFrom.id)}
            className="text-accent-text hover:underline"
          >
            <CodeText>{C.reusedFrom(reusedFrom.requestNumber)}</CodeText>
          </Link>
        </p>
      )}
      <DataTable
        data={query.data.lines}
        columns={COLUMNS}
        rowKey={(l) => l.lineId}
        label={C.title}
        dense
      />
    </DetailSection>
  );
}
