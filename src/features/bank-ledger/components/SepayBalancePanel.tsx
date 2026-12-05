"use client";

import Link from "next/link";

import { BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";

import { formatDateTime } from "@/lib/format/date";

import { FullMoney, MONO } from "@/features/reporting";
import { DataTable } from "@/components/shared/DataTable";

import { differingBalanceRows, sepayCalc } from "../selectors";

import { CalcLine, CalcList, MaybeMoney, OutcomeLine } from "./check-calc";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { BankLedger, BankLedgerRow } from "../types";

const L = BANK_LEDGER_LABELS.calc;
const CHECKS = BANK_LEDGER_LABELS.checks;

const DIFF_COLUMNS: ColumnDef<BankLedgerRow>[] = [
  {
    key: "time",
    header: BANK_LEDGER_LABELS.table.columns.time,
    cell: (row) => (
      <Link
        href={BANK_TRANSACTION_ROUTES.detail(row.id)}
        className={`${MONO} text-accent-text font-medium hover:underline`}
      >
        {formatDateTime(row.transactionAt)}
      </Link>
    ),
  },
  {
    key: "providerId",
    header: BANK_LEDGER_LABELS.table.columns.providerId,
    cell: (row) => <span className={MONO}>{row.providerTransactionId ?? "—"}</span>,
  },
  {
    key: "ledger",
    header: L.ledgerBalanceColumn,
    align: "right",
    cell: (row) => (row.balance === null ? "—" : <FullMoney amount={row.balance} />),
  },
  {
    key: "sepay",
    header: L.sepayBalanceColumn,
    align: "right",
    cell: (row) => (row.sepayBalance === null ? "—" : <FullMoney amount={row.sepayBalance} />),
  },
];

/** Phép 2: số dư cuối của sổ so với số dư SePay sau giao dịch cuối kỳ; lệch thì liệt kê các dòng hai bên báo số dư khác nhau. */
export function SepayBalancePanel({ ledger }: { ledger: BankLedger }) {
  const calc = sepayCalc(ledger.checks);
  const reason = calc.closing === null ? CHECKS.noOpeningNorSepayReason : CHECKS.noSepayReason;
  const differing = calc.outcome === "unknown" ? [] : differingBalanceRows(ledger.rows);
  return (
    <div className="space-y-4">
      <CalcList>
        <CalcLine label={L.ledgerClosing}>
          <MaybeMoney amount={calc.closing} missing={L.missing} />
        </CalcLine>
        <CalcLine label={L.sepayBalance}>
          <MaybeMoney amount={calc.sepay} missing={L.missing} />
        </CalcLine>
        <CalcLine label={L.difference} strong>
          <OutcomeLine outcome={calc.outcome} gap={calc.gap} reason={reason} />
        </CalcLine>
      </CalcList>
      {calc.outcome !== "unknown" && (
        <section aria-label={L.differingRows} className="space-y-2">
          <h3 className="text-ink-secondary text-xs font-semibold">{L.differingRows}</h3>
          {differing.length === 0 ? (
            <p className="text-ink-secondary text-sm">{L.noDifferingRows}</p>
          ) : (
            <DataTable
              data={differing}
              columns={DIFF_COLUMNS}
              rowKey={(row) => row.id}
              pageSize={10}
            />
          )}
        </section>
      )}
    </div>
  );
}
