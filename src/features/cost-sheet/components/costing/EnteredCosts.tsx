"use client";

import { ADMIN_ROUTES } from "@/constants";
import Link from "next/link";

import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";

import { usePricingCosts } from "../../queries";
import { costOriginLabel } from "../../selectors";
import { MONO, NOTE } from "../shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PricingCosts } from "../../types";

const C = COSTING_LABELS.costs;
const vnd = (n: number) => <span className="tabular-nums">{formatMoney(n, "VND")}</span>;

type Line = PricingCosts["lines"][number];
const COLUMNS: ColumnDef<Line>[] = [
  { key: "sku", header: C.sku, cell: (l) => <span className={MONO}>{l.sku}</span> },
  { key: "unitCost", header: C.unitCost, align: "right", cell: (l) => vnd(l.unitCost) },
  { key: "floor", header: C.floor, align: "right", cell: (l) => vnd(l.floorUnitPrice) },
  { key: "suggested", header: C.suggested, align: "right", cell: (l) => vnd(l.suggestedUnitPrice) },
  {
    key: "validUntil",
    header: C.validUntil,
    cell: (l) => <span className="tabular-nums">{formatDate(l.validUntil)}</span>,
  },
  { key: "origin", header: C.origin, cell: (l) => <span>{costOriginLabel(l.origin)}</span> },
  {
    key: "sheet",
    header: C.sheet,
    align: "right",
    cell: (l) => (
      <Link
        href={ADMIN_ROUTES.costSheets.detail(l.costSheetId)}
        className="text-accent-text text-xs font-medium hover:underline"
      >
        {C.open}
      </Link>
    ),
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
    <DetailPanel
      title={C.title}
      description={reusedFrom ? C.reusedFrom(reusedFrom.requestNumber) : undefined}
    >
      <DataTable
        data={query.data.lines}
        columns={COLUMNS}
        rowKey={(l) => l.lineId}
        caption={C.title}
      />
    </DetailPanel>
  );
}
