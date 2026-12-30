import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { QUOTE_SUPPLEMENT_LABELS as L } from "@/constants/labels-quote-amendment";

import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { QuoteAmendment } from "@/features/quote/quote-amendment-schemas";
import type { Quote } from "@/features/quote/types";

const money = (value: number | null | undefined) =>
  value == null ? "—" : formatMoney(value, "VND");
const NUMBER = "min-w-36 whitespace-nowrap tabular-nums";

const COLUMNS: ColumnDef<QuoteAmendment>[] = [
  {
    key: "quoteNumber",
    header: L.applied.number,
    className: "min-w-52",
    cell: (row) => (
      <Link
        href={ADMIN_ROUTES.quotes.detail(row.supplementQuoteId)}
        className={`text-accent-text hover:underline ${FACT_CODE_CLASS}`}
      >
        {row.quoteNumber}
      </Link>
    ),
  },
  {
    key: "appliedAt",
    header: L.applied.at,
    className: "min-w-40 whitespace-nowrap tabular-nums",
    cell: (row) => (row.appliedAt ? formatDateTime(row.appliedAt) : "—"),
  },
  {
    key: "contractRevision",
    header: L.applied.contract,
    className: "min-w-28 whitespace-nowrap",
    cell: (row) =>
      row.contractRevision == null ? "—" : L.applied.contractRevision(row.contractRevision),
  },
  {
    key: "totalBefore",
    header: L.applied.before,
    align: "right",
    className: NUMBER,
    cell: (row) => money(row.totalBefore),
  },
  {
    key: "totalAfter",
    header: L.applied.after,
    align: "right",
    className: `${NUMBER} font-medium`,
    cell: (row) => money(row.totalAfter),
  },
];

/** On the quote an order was made from: the supplementary quotes applied to that order since (BE `supplement.amendments`). */
export function AppliedSupplements({ quote }: { quote: Quote }) {
  const applied = quote.supplement?.amendments ?? [];
  if (applied.length === 0) return null;
  return (
    <DetailSection title={L.amendmentsTitle} bare>
      <DataTable data={applied} columns={COLUMNS} rowKey={(row) => row.supplementQuoteId} allRows />
    </DetailSection>
  );
}
