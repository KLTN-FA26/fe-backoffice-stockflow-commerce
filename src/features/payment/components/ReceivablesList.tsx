"use client";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { parseAsBoolean, parseAsString, useQueryState } from "nuqs";
import { Landmark } from "lucide-react";

import { PAYMENT_LIST_LABELS as LL, RECEIVABLES_LABELS as L } from "@/constants/labels-payment";
import {
  PAYMENT_INSTALLMENT_PERMISSIONS,
  PAYMENT_ROUTES,
  PAYMENT_STORAGE_KEYS,
  RECEIVABLES_REPORT_PERMISSIONS,
} from "@/constants/payment";
import {
  columnSummaryItem,
  columnToolbarProps,
  useColumnVisibility,
} from "@/hooks/use-column-visibility";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePagedList } from "@/hooks/use-paged-list";
import { ApiError } from "@/lib/api/error";
import { formatMoney } from "@/lib/format/money";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { ListToolbar, ToolbarSwitch } from "@/components/shared/ListToolbar";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { StatCell, StatStrip } from "@/components/shared/StatStrip";

import { useInstallments, useReceivables } from "../queries";
import { debtSplit, lateDays, oldestDueByCustomer } from "../selectors";

import {
  buildReceivableColumns,
  RECEIVABLE_COLUMN_LABELS,
  RECEIVABLE_COLUMNS,
  RECEIVABLE_DEFAULT_COLUMNS,
  RECEIVABLE_LOCKED_COLUMNS,
} from "./receivable-columns";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";
import type { ReceivableTotals } from "../types";

const NO_SORT = new Set<string>();
/** The BE's largest page. */
const LATE_PAGE_SIZE = 200;
const COPY: LoadErrorCopy = {
  pageTitle: L.pageTitle,
  notFoundTitle: L.notFoundTitle,
  notFoundDescription: L.notFoundDescription,
  forbiddenDescription: L.forbiddenDescription,
  noReadDescription: L.noReadDescription,
};

/**
 * The sums over every customer the filter keeps (BE `totals`, not the page shown), one strip per currency: the same three
 * figures as the table, in the same order, the last two adding up to the first.
 */
function ReceivableTotalsStrip({ totals }: { totals: readonly ReceivableTotals[] }) {
  if (totals.length === 0) return null;
  return (
    <section aria-label={L.totalsLabel} className="mb-3 space-y-2">
      {totals.map((t) => {
        const money = (amount: number) => formatMoney(amount, t.currency);
        const { total, overdue, notYetDue } = debtSplit(t);
        const over90 = t.aging.over90;
        return (
          <StatStrip key={t.currency} columns="grid-cols-1 sm:grid-cols-3">
            <StatCell
              label={L.totalsTitle(t.customers)}
              value={money(total)}
              note={
                total > t.owed ? L.totalsParts(money(t.owed), money(total - t.owed)) : undefined
              }
              mono
            />
            <StatCell
              label={L.overdue}
              value={money(overdue)}
              note={over90 > 0 ? L.totalsOver90(money(over90)) : undefined}
              mono
            />
            <StatCell label={L.notYetDue} value={money(notYetDue)} mono />
          </StatStrip>
        );
      })}
    </section>
  );
}

/** BE chưa có `GET /reports/receivables` → 404 (hoặc 405). */
function endpointMissing(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 405);
}

function ReceivablesContent() {
  const router = useRouter();
  const canRead = useCan(RECEIVABLES_REPORT_PERMISSIONS.read);
  const paged = usePagedList(PAYMENT_STORAGE_KEYS.receivablesConfig, NO_SORT);
  const [search, setSearch] = useQueryState("search", parseAsString.withDefault(""));
  const [overdueOnly, setOverdueOnly] = useQueryState(
    "overdueOnly",
    parseAsBoolean.withDefault(false),
  );
  const debounced = useDebouncedValue(search, 300);
  const query = useReceivables(
    {
      page: paged.apiPage,
      size: paged.pageSize,
      search: debounced.trim() || undefined,
      overdueOnly: overdueOnly || undefined,
    },
    { enabled: canRead },
  );
  const canReadInstallments = useCan(PAYMENT_INSTALLMENT_PERMISSIONS.read);
  // The report dates only what was delivered; a late payment on signing is dated by its installment. Oldest first, so the
  // days stay right for the customers who are late longest even past one page of them.
  const late = useInstallments(
    { page: 0, size: LATE_PAGE_SIZE, owing: true, overdue: true, sort: "dueDate,asc" },
    { enabled: canRead && canReadInstallments },
  );
  const oldestDue = useMemo(() => oldestDueByCustomer(late.data?.items ?? []), [late.data]);
  const columnState = useColumnVisibility(
    PAYMENT_STORAGE_KEYS.receivablesColumns,
    RECEIVABLE_COLUMNS,
    {
      defaults: RECEIVABLE_DEFAULT_COLUMNS,
      locked: RECEIVABLE_LOCKED_COLUMNS,
    },
  );
  const columns = buildReceivableColumns((row) =>
    lateDays(row, oldestDue.get(row.customerId)),
  ).filter((column) => columnState.visible.some((key) => key === column.key));
  const missing = query.isError && endpointMissing(query.error);
  // R5-11 chưa có trên máy chủ: lùi về cách xem cũ — danh sách đợt lọc "Công nợ phải thu" (owing=true, BE-5).
  useEffect(() => {
    if (missing) router.replace(PAYMENT_ROUTES.installments.receivables);
  }, [missing, router]);
  if (missing) return <PageSkeleton variant="list" />;
  const hasFilters = !!search.trim() || overdueOnly;
  const toggleOverdueOnly = (on: boolean) => {
    void setOverdueOnly(on || null);
    paged.resetPage();
  };
  const clearFilters = () => {
    void setSearch("");
    void setOverdueOnly(null);
    paged.resetPage();
  };

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {query.data && <ReceivableTotalsStrip totals={query.data.totals} />}
      {canRead && (
        <ListToolbar
          search={search}
          onSearchChange={(value) => {
            void setSearch(value);
            paged.resetPage();
          }}
          searchPlaceholder={L.searchPlaceholder}
          tools={
            <ToolbarSwitch
              label={L.overdueOnly}
              checked={overdueOnly}
              onCheckedChange={toggleOverdueOnly}
            />
          }
          {...columnToolbarProps(columnState, RECEIVABLE_COLUMN_LABELS, RECEIVABLE_COLUMNS)}
          summaryItems={[
            {
              label: LL.searchMain,
              value: search.trim() ? `“${search}”` : LL.notUsed,
              active: search.trim() !== "",
              onClear: () => void setSearch(""),
            },
            {
              label: L.overdueOnly,
              value: LL.yes,
              active: overdueOnly,
              onClear: () => toggleOverdueOnly(false),
            },
            columnSummaryItem(columnState),
          ]}
          onResetAll={() => {
            clearFilters();
            columnState.reset();
            paged.resetPage();
          }}
          resetDisabled={!hasFilters && !columnState.hasColumnConfig}
        />
      )}
      <ServerTableBody
        emptyInTable
        query={query}
        canRead={canRead}
        columns={columns}
        rowKey={(row) => row.customerId}
        dense
        // Bấm dòng = trang công nợ của khách đó (duyệt 05/12); các đợt còn nợ vẫn ở menu "⋯" của dòng
        onRowClick={(row) => router.push(PAYMENT_ROUTES.receivablesOf(row.customerId))}
        flagRow={(row) => debtSplit(row).overdue > 0}
        noun="khách còn nợ"
        errorCopy={COPY}
        hasFilters={hasFilters}
        onClearFilters={clearFilters}
        empty={{
          icon: <Landmark className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        pageSize={paged.pageSize}
        onPageChange={paged.goToPage}
        onPageSizeChange={paged.changePageSize}
        stickyHeader
      />
    </div>
  );
}

/**
 * Công nợ phải thu theo khách (BO-UX-37, BE `GET /reports/receivables`, quyền `reporting-receivables`): who owes, how much
 * of it is late and for how long, the latest first (BE order: overdue, payments on signing included). A row opens the
 * customer's own debt page, where the age groups, the credit limit and every unpaid installment are. A server without the
 * endpoint → the installment list `owing=true`.
 */
export function ReceivablesList() {
  return (
    <PermissionBoundary permissions={[RECEIVABLES_REPORT_PERMISSIONS.viewPage]} variant="list">
      <ReceivablesContent />
    </PermissionBoundary>
  );
}
