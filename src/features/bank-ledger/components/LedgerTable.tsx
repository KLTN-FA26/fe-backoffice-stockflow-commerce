"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";

import { BANK_LEDGER_DIRECTIONS, BANK_LEDGER_MATCHES } from "@/constants/bank-ledger";
import {
  BANK_TRANSACTION_PERMISSIONS,
  BANK_TRANSACTION_ROUTES,
} from "@/constants/bank-transaction";
import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";
import { RECEIVABLES_REPORT_PERMISSIONS } from "@/constants/payment";

import { useCan } from "@/lib/auth/components/Can";

import { DataTable } from "@/components/shared/DataTable";
import { HeaderOptionFilter, withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListConfigSummary } from "@/components/shared/ListConfigSummary";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Button } from "@/components/ui/button";

import { filterRows, hasRowFilter, matchOf } from "../selectors";

import { IgnoreRowDialog } from "./IgnoreRowDialog";
import { buildLedgerColumns } from "./ledger-columns";

import type { BankLedgerDirection } from "@/constants/bank-ledger";
import type { BankLedgerRow } from "../types";
import type { LedgerFilterState } from "./useLedgerFilters";

const L = BANK_LEDGER_LABELS.table;
const ALL = "ALL";
type DirectionChoice = BankLedgerDirection | typeof ALL;

const DIRECTION_OPTIONS = [
  { value: ALL, label: L.allDirections },
  ...BANK_LEDGER_DIRECTIONS.map((value) => ({ value, label: L.directions[value] })),
] satisfies { value: DirectionChoice; label: string }[];
const MATCH_OPTIONS = BANK_LEDGER_MATCHES.map((value) => ({ value, label: L.matches[value] }));

function EmptyBody({ filtered, onClear }: { filtered: boolean; onClear: () => void }) {
  return (
    <EmptyState
      icon={<ArrowLeftRight className="size-8" />}
      title={filtered ? L.emptyFiltered : L.empty}
      action={
        filtered ? (
          <Button type="button" variant="outline" size="sm" onClick={onClear}>
            {L.clearFilters}
          </Button>
        ) : undefined
      }
      className="rounded-none border-0 bg-transparent whitespace-normal"
    />
  );
}

/**
 * "Từng giao dịch (dữ liệu SePay gửi về)": mọi giao dịch của kỳ, mới nhất trước, mỗi dòng mở được chi tiết giao dịch ngân
 * hàng. BE trả cả kỳ một lần (tối đa 5.000 dòng) nên lọc chiều / khớp và chia trang làm ở FE; bộ lọc nằm trên URL.
 */
export function LedgerTable({
  rows,
  filters,
}: {
  rows: readonly BankLedgerRow[];
  filters: LedgerFilterState;
}) {
  const router = useRouter();
  const canDecide = useCan(BANK_TRANSACTION_PERMISSIONS.update);
  const canOpenDebt = useCan(RECEIVABLES_REPORT_PERMISSIONS.viewPage);
  const [ignoring, setIgnoring] = useState<BankLedgerRow | null>(null);
  const { filter } = filters;
  const visible = useMemo(() => filterRows(rows, filter), [rows, filter]);
  const columns = useMemo(
    () =>
      withHeaderFilters(buildLedgerColumns({ canDecide, canOpenDebt, onIgnore: setIgnoring }), {
        match: (
          <HeaderOptionFilter
            label={L.matchFilterLabel}
            value={filter.match}
            options={MATCH_OPTIONS}
            onChange={(value) => filters.setMatch(matchOf(value))}
            searchPlaceholder={L.matchFilterSearch}
            emptyLabel={L.matchFilterEmpty}
          />
        ),
      }),
    [canDecide, canOpenDebt, filter.match, filters],
  );
  return (
    <section aria-label={L.title} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-ink-primary text-[0.9375rem] font-semibold">{L.title}</h2>
        <SegmentedControl<DirectionChoice>
          pill
          label={L.directionGroup}
          value={filter.direction ?? ALL}
          options={DIRECTION_OPTIONS}
          onChange={(value) => filters.setDirection(value === ALL ? null : value)}
        />
      </div>
      <ListConfigSummary
        items={[
          {
            label: L.chipDirection,
            value: filter.direction ? L.directions[filter.direction] : "",
            active: filter.direction !== null,
            onClear: () => filters.setDirection(null),
          },
          {
            label: L.chipMatch,
            value: filter.match ? L.matches[filter.match] : "",
            active: filter.match !== null,
            onClear: () => filters.setMatch(null),
          },
        ]}
        onResetAll={filters.reset}
        resetDisabled={!hasRowFilter(filter)}
      />
      <DataTable
        data={visible}
        columns={columns}
        rowKey={(row) => row.id}
        dense
        label={L.title}
        onRowClick={(row) => router.push(BANK_TRANSACTION_ROUTES.detail(row.id))}
        emptyState={<EmptyBody filtered={hasRowFilter(filter)} onClear={filters.reset} />}
      />
      <IgnoreRowDialog row={ignoring} onClose={() => setIgnoring(null)} />
    </section>
  );
}
