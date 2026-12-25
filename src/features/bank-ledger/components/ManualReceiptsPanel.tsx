"use client";

import { useState } from "react";
import Link from "next/link";

import { BANK_LEDGER_LIMITS } from "@/constants/bank-ledger";
import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";
import { PAYMENT_ROUTES } from "@/constants/payment";

import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { FullMoney, LoadFailed, MONO } from "@/features/reporting";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { DataTable } from "@/components/shared/DataTable";
import { Skeleton } from "@/components/shared/Skeleton";
import { CELL } from "@/components/shared/column-helpers";

import { useManualReceipts } from "../queries";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { DateRange } from "@/lib/date-range";
import type { BankLedger, ManualReceipt } from "../types";

const L = BANK_LEDGER_LABELS.calc;
const C = L.manualColumns;

const COLUMNS: ColumnDef<ManualReceipt>[] = [
  {
    key: "receipt",
    header: C.receipt,
    cell: (row) => (
      <Link
        href={PAYMENT_ROUTES.receipts.detail(row.receiptId)}
        className={`${MONO} text-accent-text font-medium hover:underline`}
      >
        {row.reference}
      </Link>
    ),
  },
  {
    key: "receivedOn",
    header: C.receivedOn,
    cell: (row) => <span className={CELL.date}>{formatDate(row.receivedOn)}</span>,
  },
  {
    key: "customer",
    header: C.customer,
    cell: (row) => (
      <CustomerName
        id={row.customerId}
        name={row.customerName}
        code={row.customerCode}
        className={CELL.name}
      />
    ),
  },
  {
    key: "amount",
    header: C.amount,
    align: "right",
    cell: (row) => <FullMoney amount={row.amount} />,
  },
  {
    key: "note",
    header: C.note,
    className: "min-w-40 whitespace-normal",
    cell: (row) => row.note ?? "—",
  },
  { key: "recordedBy", header: C.recordedBy, cell: (row) => row.recordedByName ?? "—" },
];

/** Phép 4: các phiếu thu RECORDED trong kỳ không có giao dịch ngân hàng phía sau (lập tay); số dòng và tổng bằng ô đối chiếu. */
export function ManualReceiptsPanel({
  ledger,
  range,
  enabled,
}: {
  ledger: BankLedger;
  range: DateRange;
  enabled: boolean;
}) {
  const [page, setPage] = useState(0);
  const [size, setSize] = useState<number>(BANK_LEDGER_LIMITS.manualReceiptsPageSize);
  const query = useManualReceipts(range, page, size, enabled);
  const { count, amount } = ledger.checks.manualReceipts;
  return (
    <div className="space-y-3">
      <p className="text-ink-secondary text-sm">
        {L.manualTotal(formatNumber(count))} ·{" "}
        <FullMoney amount={amount} className="text-ink-primary" />
      </p>
      {query.isPending && <Skeleton className="h-32 w-full" aria-busy="true" />}
      {query.isError && <LoadFailed onRetry={() => void query.refetch()} />}
      {query.data &&
        (query.data.items.length === 0 ? (
          <p className="text-ink-secondary text-sm">{L.manualEmpty}</p>
        ) : (
          <DataTable
            data={query.data.items}
            columns={COLUMNS}
            rowKey={(row) => row.receiptId}
            serverPagination={{
              page: query.data.page,
              size: query.data.size,
              totalElements: query.data.totalElements,
              totalPages: query.data.totalPages,
              hasNext: query.data.hasNext,
              hasPrevious: query.data.hasPrevious,
              onPageChange: setPage,
              onPageSizeChange: (next) => {
                setSize(next);
                setPage(0);
              },
            }}
          />
        ))}
    </div>
  );
}
