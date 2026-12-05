"use client";

import { parseAsString, useQueryStates } from "nuqs";
import { BookOpen } from "lucide-react";

import { CUSTOMER_PERMISSIONS } from "@/constants";
import { ACCOUNTING_REPORT_LABELS } from "@/constants/labels-accounting-report";
import { PAYMENT_RECEIPT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import { ACCOUNTING_REPORT_PERMISSIONS } from "@/constants/permissions";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { usePagedList } from "@/hooks/use-paged-list";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatDate, toLocalIsoDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { FilterSelect } from "@/components/backoffice/FilterSelect";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { moneyTableColumns } from "@/components/shared/MoneyTableColumns";
import { Button } from "@/components/ui/button";

import { useReceiptsBook, useReceiptsBookRows } from "../queries";
import { resolvePeriod } from "../selectors";

import { ExportButton, PeriodFilter, ReportMoney, reportCopy } from "./ReportParts";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ReceiptsBookFilter } from "../selectors";
import type { ReceiptsBookRow } from "../types";

const L = ACCOUNTING_REPORT_LABELS.receiptsBook;
const C = L.columns;
const NO_SORT = new Set<string>();
const STATUSES = ["RECORDED", "VOIDED"] as const;
const PARSERS = {
  from: parseAsString,
  to: parseAsString,
  customerId: parseAsString,
  status: parseAsString,
};
const DASH = "—";
const MUTED = "text-ink-tertiary block text-xs";

const unique = (values: readonly (string | null | undefined)[]) => [
  ...new Set(values.filter((value): value is string => !!value)),
];

const COLUMNS: ColumnDef<ReceiptsBookRow>[] = [
  { key: "receivedOn", header: C.receivedOn, cell: (row) => formatDate(row.receivedOn) },
  {
    key: "reference",
    header: C.reference,
    cell: (row) => (
      <PermittedLink
        permission={PAYMENT_RECEIPT_PERMISSIONS.viewPage}
        href={PAYMENT_ROUTES.receipts.detail(row.id)}
        className="text-accent-text font-mono hover:underline"
        plainClassName="font-mono"
      >
        {row.reference}
      </PermittedLink>
    ),
  },
  {
    key: "customer",
    header: C.customer,
    cell: (row) =>
      row.customerId ? (
        <CustomerName id={row.customerId} name={row.customerName} code={row.customerCode} />
      ) : (
        DASH
      ),
  },
  {
    key: "amount",
    header: C.amount,
    align: "right",
    cell: (row) => <ReportMoney amount={row.amount} currency={row.currency} />,
  },
  {
    key: "installments",
    header: C.installments,
    cell: (row) => row.lines.map((line) => line.seq).join(", ") || DASH,
  },
  {
    key: "contract",
    header: C.contract,
    cell: (row) => unique(row.lines.map((line) => line.contractNumber)).join(", ") || DASH,
  },
  {
    key: "source",
    header: C.source,
    cell: (row) =>
      row.source === "SEPAY" ? (
        <>
          {L.sepay}
          {row.sepayId && <span className={`${MUTED} font-mono`}>{row.sepayId}</span>}
        </>
      ) : (
        DASH
      ),
  },
  { key: "recordedBy", header: C.recordedBy, cell: (row) => row.recordedByName ?? DASH },
  {
    key: "status",
    header: C.status,
    cell: (row) => (
      <>
        {L.statuses[row.status] ?? row.status}
        {row.voidedAt && (
          <span className={MUTED}>{L.voidedOn(formatDate(toLocalIsoDate(row.voidedAt)))}</span>
        )}
      </>
    ),
  },
];

const TABLE_COLUMNS = moneyTableColumns(COLUMNS, {
  receivedOn: "date",
  reference: "code",
  installments: "status",
  contract: "code",
  source: "status",
});

/** "N phiếu đã ghi · Tổng thu X" của MỌI phiếu khớp bộ lọc (BE chỉ tính phiếu RECORDED), mỗi tiền tệ một đoạn. */
function ReceiptsBookTotals({
  params,
  enabled,
}: {
  params: Parameters<typeof useReceiptsBook>[0];
  enabled: boolean;
}) {
  const book = useReceiptsBook(params, enabled);
  if (!book.data) return null;
  return (
    <p className="text-ink-secondary mb-3 text-sm" aria-live="polite">
      {book.data.totals.map((total, index) => (
        <span key={total.currency}>
          {index > 0 && " · "}
          <span className="tabular-nums">{L.summary(total.recordedCount)}</span>
          {" · "}
          {L.summaryTotal}{" "}
          <span className="text-ink-primary font-semibold tabular-nums">
            {formatMoney(total.recordedAmount, total.currency)}
          </span>
        </span>
      ))}
    </p>
  );
}

function ReportContent() {
  const canRead = useCan(ACCOUNTING_REPORT_PERMISSIONS.read);
  const canPickCustomer = useCan(CUSTOMER_PERMISSIONS.read);
  const paged = usePagedList(STORAGE_KEYS.adminReceiptsBookConfig, NO_SORT);
  const [q, setQ] = useQueryStates(PARSERS);
  const period = resolvePeriod(q.from, q.to);
  const status = STATUSES.find((value) => value === q.status) ?? null;
  // Một bộ lọc cho bảng, dòng tổng và Excel
  const filter: ReceiptsBookFilter = {
    from: period.range.from,
    to: period.range.to,
    customerId: q.customerId || undefined,
    status: status ?? undefined,
  };
  const set = (patch: Partial<Record<keyof typeof PARSERS, string | null>>) => {
    void setQ(patch);
    paged.resetPage();
  };
  const hasFilters = !!q.from || !!q.to || !!q.customerId || !!status;
  const enabled = canRead && period.error === null;
  const params = { ...filter, page: paged.apiPage, size: paged.pageSize };
  const rows = useReceiptsBookRows(params, enabled);

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead && (
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <PeriodFilter
            idPrefix="receipts-book"
            range={period.range}
            error={period.error}
            onFrom={(value) => set({ from: value || null })}
            onTo={(value) => set({ to: value || null })}
          />
          {canPickCustomer && (
            <CustomerPicker
              mode="filter"
              idPrefix="receipts-book"
              value={q.customerId ?? ""}
              onChange={(value) => set({ customerId: value || null })}
            />
          )}
          <FilterSelect
            id="receipts-book-status"
            label={L.status}
            allLabel={L.statusAll}
            value={status}
            options={STATUSES.map((value) => ({ value, label: L.statuses[value] ?? value }))}
            onChange={(value) => set({ status: value })}
          />
          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => set({ from: null, to: null, customerId: null, status: null })}
            >
              {ACCOUNTING_REPORT_LABELS.clear}
            </Button>
          )}
          <div className="ml-auto">
            <ExportButton kind="receipts-book" filter={{ ...filter }} disabled={!enabled} />
          </div>
        </div>
      )}
      <ReceiptsBookTotals params={params} enabled={enabled} />
      <ServerTableBody
        query={rows}
        canRead={canRead}
        columns={TABLE_COLUMNS}
        rowKey={(row) => row.id}
        noun={L.noun}
        errorCopy={reportCopy(L.pageTitle)}
        // Kỳ là phạm vi của sổ, không phải bộ lọc: kỳ trống hiện "Kỳ chưa có phiếu", không phải "lọc không ra"
        hasFilters={!!q.customerId || !!status}
        onClearFilters={() => set({ from: null, to: null, customerId: null, status: null })}
        empty={{
          icon: <BookOpen className="size-8" />,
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
 * Sổ thu tiền (K7, BE `GET /reports/accounting/receipts-book`): phiếu thu theo ngày thu trong kỳ, cả phiếu đã huỷ; tổng
 * chỉ tính phiếu đã ghi. Lọc kỳ / khách / trạng thái ở URL; "Xuất Excel" cùng bộ lọc. Cổng trang `reporting-accounting`
 * VIEW_PAGE + READ (UI-only, BE kiểm lại).
 */
export function ReceiptsBookReport() {
  return (
    <PermissionBoundary
      permissions={[ACCOUNTING_REPORT_PERMISSIONS.viewPage, ACCOUNTING_REPORT_PERMISSIONS.read]}
      variant="list"
    >
      <ReportContent />
    </PermissionBoundary>
  );
}
