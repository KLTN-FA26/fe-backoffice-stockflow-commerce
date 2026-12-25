import { cn } from "cn";
import Link from "next/link";

import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { CodeText } from "@/components/shared/CodeText";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { UrgentRow } from "../../urgent-rows";

const L = FINANCE_REPORT_LABELS.urgent;
const C = L.columns;

/** Two rows of one kind would share a link name, so the name goes on to say whose and which paper. */
const nameOf = (row: UrgentRow) =>
  [L.kinds[row.kind], [row.customerName, row.detail].filter(Boolean).join(", ")]
    .filter(Boolean)
    .join(": ");

export const URGENT_COLUMNS: ColumnDef<UrgentRow>[] = [
  {
    key: "kind",
    header: C.kind,
    className: "w-56",
    cell: (row) => (
      <Link
        href={row.href}
        aria-label={nameOf(row)}
        className="text-accent-text text-[0.8125rem] font-medium hover:underline"
        onClick={(event) => event.stopPropagation()}
      >
        {L.kinds[row.kind]}
      </Link>
    ),
  },
  {
    key: "customer",
    header: C.customer,
    className: "min-w-44 whitespace-normal",
    cell: (row) => (
      <CustomerName id={row.customerId} name={row.customerName} className={CELL.name} />
    ),
  },
  {
    key: "detail",
    header: C.detail,
    className: "min-w-56 whitespace-normal",
    cell: (row) =>
      row.detail ? (
        <span className={cn(CELL.text, "line-clamp-2")} title={row.detail}>
          <CodeText>{row.detail}</CodeText>
        </span>
      ) : (
        <EmptyCell />
      ),
  },
  {
    key: "amount",
    header: C.amount,
    align: "right",
    cell: (row) => (row.amount ? <span className={CELL.number}>{row.amount}</span> : <EmptyCell />),
  },
  {
    key: "time",
    header: C.time,
    cell: (row) =>
      row.time ? (
        <span className={cn(CELL.date, row.time.late && "text-danger font-medium")}>
          {row.time.text}
        </span>
      ) : (
        <EmptyCell />
      ),
  },
];
