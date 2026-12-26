"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { FINANCE_LIMITS } from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";

import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { PanelState } from "@/components/shared/PanelState";
import { PANEL_LINK_CLASS } from "@/components/shared/QueryPanel";
import { Button } from "@/components/ui/button";

import { URGENT_COLUMNS } from "./urgent-columns";
import { useUrgentToday } from "./useUrgentToday";

import type { UrgentSource } from "./useUrgentToday";

const L = FINANCE_REPORT_LABELS.urgent;

/** The most rows the table can hold: each kind is capped. */
const MAX_ROWS =
  FINANCE_LIMITS.urgentBankTransactions +
  FINANCE_LIMITS.urgentInstallments +
  FINANCE_LIMITS.urgentEInvoices +
  2 * FINANCE_LIMITS.urgentApprovals;

/** What the table does not say by itself: a kind that has more rows than shown, and a kind that could not be read. */
function Remarks({ sources }: { sources: readonly UrgentSource[] }) {
  const remarks = sources.filter(
    (source) => source.query.isError || source.total > source.rows.length,
  );
  if (remarks.length === 0) return null;
  return (
    <ul className="text-ink-secondary flex flex-wrap gap-x-6 gap-y-1 border-t border-(--table-line) px-4 py-2.5 text-[0.8125rem] first:border-t-0">
      {remarks.map(({ kind, query, rows, total, listHref }) => {
        const name = L.kinds[kind];
        return (
          <li key={kind} className="flex items-baseline gap-2">
            {query.isError ? (
              <>
                <span role="alert" className="text-danger">
                  {L.failed(name)}
                </span>
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0"
                  aria-label={L.of(FINANCE_REPORT_LABELS.retry, name)}
                  onClick={() => void query.refetch()}
                >
                  {FINANCE_REPORT_LABELS.retry}
                </Button>
              </>
            ) : (
              <>
                <span className="tabular-nums">{L.shown(name, rows.length, total)}</span>
                <Link
                  href={listHref}
                  aria-label={L.of(L.seeAll, name)}
                  className={PANEL_LINK_CLASS}
                >
                  {L.seeAll}
                </Link>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * "Cần xử lý hôm nay" of the accountant's home: every kind of thing to do in one table, its customer, amount and time in
 * columns of their own so two rows can be weighed against each other. The kinds are read side by side; one that fails says
 * so under the table and the others stay.
 */
export function UrgentToday() {
  const router = useRouter();
  const sources = useUrgentToday();
  const pending = sources.some((source) => source.query.isPending);
  const failed = sources.some((source) => source.query.isError);
  const rows = sources.flatMap((source) => source.rows);
  const nothing = !pending && !failed && rows.length === 0;
  return (
    <DetailPanel title={L.title} flush={!pending && !nothing}>
      {pending || nothing ? (
        <PanelState pending={pending} empty={FINANCE_REPORT_LABELS.noWork} />
      ) : (
        <>
          {rows.length > 0 && (
            <DataTable
              columns={URGENT_COLUMNS}
              data={rows}
              rowKey={(row) => row.key}
              label={L.title}
              onRowClick={(row) => router.push(row.href)}
              // Every row on one page: the size was the first render's row count, which the later kinds outgrew
              pageSize={MAX_ROWS}
              pageSizeOptions={[MAX_ROWS]}
            />
          )}
          <Remarks sources={sources} />
        </>
      )}
    </DetailPanel>
  );
}
