"use client";

import { parseAsString, useQueryStates } from "nuqs";
import { BookUser, UserSearch } from "lucide-react";

import { ACCOUNTING_REPORT_LABELS } from "@/constants/labels-accounting-report";
import { ACCOUNTING_REPORT_PERMISSIONS } from "@/constants/permissions";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { usePagedList } from "@/hooks/use-paged-list";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { EmptyState } from "@/components/shared/EmptyState";
import { moneyTableColumns } from "@/components/shared/MoneyTableColumns";
import { CollapsibleRow } from "@/components/shared/MoreToggle";
import { StatCell, StatStrip } from "@/components/shared/StatStrip";

import { useCustomerLedger, useCustomerLedgerRows } from "../queries";
import { resolvePeriod } from "../selectors";

import { ExportButton, PeriodFilter, ReportMoney, reportCopy } from "./ReportParts";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CustomerLedgerFilter, Paging } from "../selectors";
import type { DebtEvent, LedgerRow } from "../types";

const L = ACCOUNTING_REPORT_LABELS.ledger;
const C = L.columns;
const NO_SORT = new Set<string>();
const PARSERS = { from: parseAsString, to: parseAsString, customerId: parseAsString };
const DASH = "—";
const MUTED = "text-ink-tertiary block text-xs";

const kindText = (event: DebtEvent) => L.kinds[event.kind] ?? event.kind;
const installmentText = (event: DebtEvent) =>
  event.seq == null ? DASH : L.installment(event.seq, event.name);

/** Nợ / có 0 của chứng từ không làm đổi nợ thì để trống — chỉ số làm đổi nợ mới hiện. */
function Movement({ amount, row }: { amount: number; row: LedgerRow }) {
  if (amount === 0) return <span className="text-ink-tertiary">{DASH}</span>;
  return <ReportMoney amount={amount} currency={row.evidence.currency} />;
}

const COLUMNS: ColumnDef<LedgerRow>[] = [
  {
    key: "date",
    header: C.date,
    cell: (row) => (row.evidence.date ? formatDate(row.evidence.date) : DASH),
  },
  {
    key: "kind",
    header: C.kind,
    cell: (row) => (
      <>
        {kindText(row.evidence)}
        {!row.evidence.affectsOwed && <span className={MUTED}>{L.notCounted}</span>}
      </>
    ),
  },
  { key: "reference", header: C.reference, cell: (row) => row.evidence.reference ?? DASH },
  { key: "contract", header: C.contract, cell: (row) => row.evidence.contractNumber ?? DASH },
  { key: "order", header: C.order, cell: (row) => row.evidence.orderNumber ?? DASH },
  { key: "installment", header: C.installment, cell: (row) => installmentText(row.evidence) },
  {
    key: "debit",
    header: C.debit,
    align: "right",
    cell: (row) => <Movement amount={row.debit} row={row} />,
  },
  {
    key: "credit",
    header: C.credit,
    align: "right",
    cell: (row) => <Movement amount={row.credit} row={row} />,
  },
  {
    key: "balance",
    header: C.balance,
    align: "right",
    cell: (row) => (
      <span className="font-semibold">
        {formatMoney(row.runningBalance, row.evidence.currency)}
      </span>
    ),
  },
];

const TABLE_COLUMNS = moneyTableColumns(COLUMNS, {
  date: "date",
  kind: "status",
  reference: "code",
  contract: "code",
  order: "code",
});

/** Đầu kỳ / phát sinh nợ / phát sinh có / cuối kỳ của cả kỳ (không theo trang), mỗi tiền tệ một dải. */
function LedgerBalances({
  params,
  enabled,
}: {
  params: CustomerLedgerFilter & Paging;
  enabled: boolean;
}) {
  const ledger = useCustomerLedger(params, enabled);
  const data = ledger.data;
  if (!data) return null;
  return (
    <div className="mb-3 space-y-3">
      {data.balances.map((balance) => (
        <StatStrip key={balance.currency} columns="grid-cols-4">
          <StatCell label={L.opening} mono value={formatMoney(balance.opening, balance.currency)} />
          <StatCell label={L.debits} mono value={formatMoney(balance.debits, balance.currency)} />
          <StatCell label={L.credits} mono value={formatMoney(balance.credits, balance.currency)} />
          <StatCell label={L.closing} mono value={formatMoney(balance.closing, balance.currency)} />
        </StatStrip>
      ))}
      {data.undatedEvidence.length > 0 && (
        <CollapsibleRow title={L.undatedTitle(data.undatedEvidence.length)}>
          <ul className="divide-y divide-(--table-line) text-sm">
            {data.undatedEvidence.map((event) => (
              <li key={event.key} className="flex items-center gap-6 py-2">
                <span className="w-28">{kindText(event)}</span>
                <span className="font-mono">{event.reference ?? DASH}</span>
                <span>{installmentText(event)}</span>
                {event.amount != null && (
                  <span className="ml-auto tabular-nums">
                    {formatMoney(event.amount, event.currency)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </CollapsibleRow>
      )}
    </div>
  );
}

function ReportContent() {
  const canRead = useCan(ACCOUNTING_REPORT_PERMISSIONS.read);
  const paged = usePagedList(STORAGE_KEYS.adminCustomerLedgerConfig, NO_SORT);
  const [q, setQ] = useQueryStates(PARSERS);
  const period = resolvePeriod(q.from, q.to);
  const customerId = q.customerId ?? "";
  const filter: CustomerLedgerFilter = {
    customerId,
    from: period.range.from,
    to: period.range.to,
  };
  const set = (patch: Partial<Record<keyof typeof PARSERS, string | null>>) => {
    void setQ(patch);
    paged.resetPage();
  };
  const enabled = canRead && !!customerId && period.error === null;
  const params = { ...filter, page: paged.apiPage, size: paged.pageSize };
  const rows = useCustomerLedgerRows(params, enabled);
  const clear = () => set({ from: null, to: null });

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <p className="text-ink-tertiary mb-2 text-xs">{L.scopeNote}</p>
      {canRead && (
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <CustomerPicker
            mode="filter"
            idPrefix="customer-ledger"
            value={customerId}
            onChange={(value) => set({ customerId: value || null })}
          />
          <PeriodFilter
            idPrefix="customer-ledger"
            range={period.range}
            error={period.error}
            onFrom={(value) => set({ from: value || null })}
            onTo={(value) => set({ to: value || null })}
          />
          <div className="ml-auto">
            <ExportButton kind="customer-ledger" filter={{ ...filter }} disabled={!enabled} />
          </div>
        </div>
      )}
      {canRead && !customerId ? (
        <EmptyState
          icon={<UserSearch className="size-8" />}
          title={L.pickCustomer}
          description={L.pickCustomerHint}
        />
      ) : (
        <>
          <LedgerBalances params={params} enabled={enabled} />
          <ServerTableBody
            query={rows}
            canRead={canRead}
            columns={TABLE_COLUMNS}
            rowKey={(row) => row.evidence.key}
            noun={L.noun}
            errorCopy={reportCopy(L.pageTitle, L.customerNotFound)}
            hasFilters={false}
            onClearFilters={clear}
            empty={{
              icon: <BookUser className="size-8" />,
              title: L.emptyTitle,
              description: L.emptyDescription,
            }}
            pageSize={paged.pageSize}
            onPageChange={paged.goToPage}
            onPageSizeChange={paged.changePageSize}
            stickyHeader
          />
        </>
      )}
    </div>
  );
}

/**
 * Sổ công nợ theo khách (K7, BE `GET /reports/accounting/customer-ledger`): một khách, một kỳ — đầu kỳ, từng chứng từ
 * làm đổi nợ (nợ tăng / có giảm) với dư nợ chạy, cuối kỳ; cùng phạm vi "Tổng nợ" của Công nợ phải thu (K3). Chứng từ
 * chỉ để tham khảo (đợt trước giao, quyết toán, hoàn tiền) hiện nợ / có trống. Chứng từ BE không còn ngày liệt kê riêng.
 */
export function CustomerLedgerReport() {
  return (
    <PermissionBoundary
      permissions={[ACCOUNTING_REPORT_PERMISSIONS.viewPage, ACCOUNTING_REPORT_PERMISSIONS.read]}
      variant="list"
    >
      <ReportContent />
    </PermissionBoundary>
  );
}
